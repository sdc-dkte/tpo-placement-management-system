const prisma = require("../prismaClient");
const eligibilityService = require("../services/eligibility.service");

/**
 * Evaluates candidate students for a drive.
 * GET /api/v1/eligibility/drives/:driveId/students
 */
const getDriveEligibleStudents = async (req, res) => {
    try {
        const { driveId } = req.params;
        const result = await eligibilityService.getEligibleStudentsForDrive(driveId, req.query);

        if (!result) {
            return res.status(404).json({
                success: false,
                message: `Placement drive with ID ${driveId} not found.`,
            });
        }

        return res.status(200).json({
            success: true,
            drive: result.drive,
            criteria: result.criteria,
            summary: result.summary,
            pagination: result.pagination,
            data: result.data,
        });
    } catch (error) {
        console.error("Eligibility controller error:", error);
        const statusCode = error.statusCode || 500;
        return res.status(statusCode).json({
            success: false,
            message: error.message || "Failed to calculate eligible students.",
        });
    }
};

/**
 * Checks a specific student's eligibility for a specific drive.
 * GET /api/v1/eligibility/drives/:driveId/students/:studentId
 */
const checkSpecificStudentEligibility = async (req, res) => {
    try {
        const { driveId, studentId } = req.params;

        const result = await eligibilityService.checkStudentDriveEligibility(
            studentId,
            driveId
        );

        if (result.error) {
            return res.status(400).json({
                success: false,
                message: result.message,
            });
        }

        if (result.notFound) {
            return res.status(404).json({
                success: false,
                message: result.message,
            });
        }

        return res.status(200).json({
            success: true,
            data: result,
        });
    } catch (error) {
        console.error("Eligibility check error:", error);
        const statusCode = error.statusCode || 500;
        return res.status(statusCode).json({
            success: false,
            message: error.message || "Failed to check student eligibility.",
        });
    }
};


/**
 * Approves a student's eligibility exception for a specific drive.
 * POST /api/v1/eligibility/drives/:driveId/students/:studentId/exception
 */
const approveDriveEligibilityException = async (req, res) => {
    try {
        const driveId = Number(req.params.driveId);
        const studentId = Number(req.params.studentId);
        const { reasonCode, reasonDetails } = req.body || {};

        if (
            !Number.isSafeInteger(driveId) || driveId <= 0 ||
            !Number.isSafeInteger(studentId) || studentId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid drive ID or student ID.",
            });
        }

        const allowedReasons = [
            "RECRUITER_APPROVAL",
            "COLLEGE_APPROVED",
            "OTHER",
        ];

        if (!allowedReasons.includes(reasonCode)) {
            return res.status(400).json({
                success: false,
                message: "Invalid approval reason code.",
            });
        }

        const details = typeof reasonDetails === "string"
            ? reasonDetails.trim()
            : "";

        if (reasonCode === "OTHER" && !details) {
            return res.status(400).json({
                success: false,
                message: "Reason details are required when reason code is OTHER.",
            });
        }

        const [student, drive] = await Promise.all([
            prisma.student.findUnique({
                where: { id: studentId },
                include: {
                    department: true,
                    selections: {
                        where: {
                            isVoided: false,
                        },
                    },
                    user: {
                        select: { isActive: true },
                    },
                },
            }),
            prisma.placementDrive.findUnique({
                where: { id: driveId },
                include: {
                    company: {
                        select: { isActive: true },
                    },
                    eligibilityCriteria: true,
                    eligibleBranches: true,
                    eligibleYears: true,
                },
            }),
        ]);

        if (!student) {
            return res.status(404).json({
                success: false,
                message: "Student record not found.",
            });
        }

        if (student.user?.isActive !== true) {
            return res.status(400).json({
                success: false,
                message: "Cannot approve an exception for an inactive student account.",
            });
        }

        if (!drive) {
            return res.status(404).json({
                success: false,
                message: "Placement drive not found.",
            });
        }

        if (
            !drive.company?.isActive ||
            !["UPCOMING", "ONGOING"].includes(drive.status)
        ) {
            return res.status(400).json({
                success: false,
                message: "Exceptions can only be approved for upcoming or ongoing drives belonging to an active company.",
            });
        }

        if (!drive.eligibilityCriteria) {
            return res.status(400).json({
                success: false,
                message: "Cannot approve an exception because eligibility criteria are not configured for this drive.",
            });
        }

        // Capture the student's original failed rules before applying the exception.
        const evaluation = eligibilityService.evaluateStudentEligibility(
            student,
            drive.eligibilityCriteria || {},
            drive.eligibleBranches.map((branch) => branch.departmentId),
            drive.eligibleYears.map((year) => year.graduationYear),
            false
        );

        const actorId = req.user.id;
        const now = new Date();

        const result = await prisma.$transaction(async (tx) => {
            const existing = await tx.driveEligibilityException.findUnique({
                where: {
                    studentId_driveId: { studentId, driveId },
                },
            });

            if (existing?.isActive) {
                return { alreadyActive: true };
            }

            const exception = existing
                ? await tx.driveEligibilityException.update({
                    where: { id: existing.id },
                    data: {
                        isActive: true,
                        reasonCode,
                        reasonDetails: reasonCode === "OTHER" ? details : null,
                        approvedByUserId: actorId,
                        approvedAt: now,
                        revokedByUserId: null,
                        revokedAt: null,
                    },
                })
                : await tx.driveEligibilityException.create({
                    data: {
                        studentId,
                        driveId,
                        reasonCode,
                        reasonDetails: reasonCode === "OTHER" ? details : null,
                        approvedByUserId: actorId,
                        approvedAt: now,
                    },
                });

            await tx.driveEligibilityExceptionHistory.create({
                data: {
                    exceptionId: exception.id,
                    studentId,
                    driveId,
                    action: "APPROVED",
                    reasonCode,
                    reasonDetails: reasonCode === "OTHER" ? details : null,
                    affectedRules: evaluation.reasons,
                    performedByUserId: actorId,
                    createdAt: now,
                },
            });

            return { exception };
        });

        if (result.alreadyActive) {
            return res.status(409).json({
                success: false,
                message: "An active eligibility exception already exists for this student and drive.",
            });
        }

        return res.status(201).json({
            success: true,
            message: "Drive eligibility exception approved successfully.",
            data: result.exception,
        });
    } catch (error) {
        console.error("Drive eligibility exception approval error:", error);

        if (error.code === "P2002") {
            return res.status(409).json({
                success: false,
                message: "An eligibility exception already exists for this student and drive.",
            });
        }

        return res.status(500).json({
            success: false,
            message: "Failed to approve drive eligibility exception.",
        });
    }
};


const revokeDriveEligibilityException = async (req, res) => {
    try {
        const driveId = Number(req.params.driveId);
        const studentId = Number(req.params.studentId);
        const { reasonCode, reasonDetails } = req.body || {};

        if (
            !Number.isSafeInteger(driveId) || driveId <= 0 ||
            !Number.isSafeInteger(studentId) || studentId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid drive ID or student ID.",
            });
        }

        const allowedReasons = [
            "RECRUITER_WITHDREW_APPROVAL",
            "OTHER",
        ];

        if (!allowedReasons.includes(reasonCode)) {
            return res.status(400).json({
                success: false,
                message: "Invalid revocation reason code.",
            });
        }

        const details = typeof reasonDetails === "string"
            ? reasonDetails.trim()
            : "";

        if (reasonCode === "OTHER" && !details) {
            return res.status(400).json({
                success: false,
                message: "Reason details are required when reason code is OTHER.",
            });
        }

        const actorId = req.user.id;
        const now = new Date();

        const result = await prisma.$transaction(async (tx) => {
            const exception = await tx.driveEligibilityException.findUnique({
                where: {
                    studentId_driveId: { studentId, driveId },
                },
            });

            if (!exception) {
                return { notFound: true };
            }

            if (!exception.isActive) {
                return { alreadyRevoked: true };
            }

            const approvalHistory = await tx.driveEligibilityExceptionHistory.findFirst({
                where: {
                    exceptionId: exception.id,
                    action: "APPROVED",
                },
                orderBy: {
                    createdAt: "desc",
                },
                select: {
                    affectedRules: true,
                },
            });

            const updatedException = await tx.driveEligibilityException.update({
                where: { id: exception.id },
                data: {
                    isActive: false,
                    revokedByUserId: actorId,
                    revokedAt: now,
                },
            });

            await tx.driveEligibilityExceptionHistory.create({
                data: {
                    exceptionId: exception.id,
                    studentId,
                    driveId,
                    action: "REVOKED",
                    reasonCode,
                    reasonDetails: reasonCode === "OTHER" ? details : null,
                    affectedRules: approvalHistory?.affectedRules ?? null,
                    performedByUserId: actorId,
                    createdAt: now,
                },
            });

            return { exception: updatedException };
        });

        if (result.notFound) {
            return res.status(404).json({
                success: false,
                message: "Eligibility exception not found.",
            });
        }

        if (result.alreadyRevoked) {
            return res.status(409).json({
                success: false,
                message: "This eligibility exception has already been revoked.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Drive eligibility exception revoked successfully.",
            data: result.exception,
        });
    } catch (error) {
        console.error("Drive eligibility exception revocation error:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to revoke drive eligibility exception.",
        });
    }
};


module.exports = {
    getDriveEligibleStudents,
    checkSpecificStudentEligibility,
    approveDriveEligibilityException,
    revokeDriveEligibilityException,
};
