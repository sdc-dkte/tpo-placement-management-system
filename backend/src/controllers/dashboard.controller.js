
const prisma = require("../prismaClient");

const PLACED_STATUSES = ["SELECTED", "OFFER_ACCEPTED"];

// Returns at most one qualifying selection per student.
// This also prevents duplicate records from inflating dashboard metrics.
const getOnePlacedSelectionPerStudent = (selections) => {
    const selectionMap = new Map();

    for (const selection of selections) {
        if (!selectionMap.has(selection.studentId)) {
            selectionMap.set(selection.studentId, selection);
        }
    }

    return Array.from(selectionMap.values());
};

const getOverview = async (req, res, next) => {
    try {
        const [
            totalStudents,
            selections,
            upcomingDrives,
            ongoingDrives,
            departments,
        ] = await Promise.all([
            prisma.student.count({
                where: {
                    user: {
                        is: {
                            isActive: true,
                        },
                    },
                },
            }),

            prisma.studentSelection.findMany({
                where: {
                    isVoided: false,
                    status: {
                        in: PLACED_STATUSES,
                    },
                    student: {
                        user: {
                            is: {
                                isActive: true,
                            },
                        },
                    },
                },
                orderBy: {
                    id: "asc",
                },
                select: {
                    studentId: true,
                    packageLPA: true,
                    student: {
                        select: {
                            departmentId: true,
                        },
                    },
                },
            }),

            prisma.placementDrive.count({
                where: { status: "UPCOMING" },
            }),

            prisma.placementDrive.count({
                where: { status: "ONGOING" },
            }),

            prisma.department.findMany({
                select: {
                    id: true,
                    name: true,
                    code: true,
                    students: {
                        where: {
                            user: {
                                is: {
                                    isActive: true,
                                },
                            },
                        },
                        select: {
                            id: true,
                            selections: {
                                where: {
                                    isVoided: false,
                                    status: {
                                        in: PLACED_STATUSES,
                                    },
                                },
                                orderBy: {
                                    id: "asc",
                                },
                                select: {
                                    status: true,
                                    packageLPA: true,
                                    studentId: true,
                                },
                            },
                        },
                    },
                },
                orderBy: { name: "asc" },
            }),
        ]);

        // One qualifying selection per student.
        const placedSelections =
            getOnePlacedSelectionPerStudent(selections);

        const placedStudents = placedSelections.length;
        const unplacedStudents = totalStudents - placedStudents;

        const packages = placedSelections.map(
            (selection) => selection.packageLPA
        );

        const totalPackage = packages.reduce(
            (sum, packageLPA) => sum + packageLPA,
            0
        );

        const departmentSummaries = departments.map((department) => {
            const students = department.students;

            const departmentPlacedSelections = students
                .map((student) =>
                    student.selections.find((selection) =>
                        PLACED_STATUSES.includes(selection.status)
                    )
                )
                .filter(Boolean);

            const departmentPlaced =
                departmentPlacedSelections.length;

            const departmentPackages =
                departmentPlacedSelections.map(
                    (selection) => selection.packageLPA
                );

            return {
                departmentId: department.id,
                departmentName: department.name,
                departmentCode: department.code,
                totalStudents: students.length,
                placedStudents: departmentPlaced,
                unplacedStudents: students.length - departmentPlaced,
                placementPercentage:
                    students.length > 0
                        ? Number(
                            ((departmentPlaced / students.length) * 100).toFixed(2)
                        )
                        : 0,
                averagePackage:
                    departmentPackages.length > 0
                        ? Number(
                            (
                                departmentPackages.reduce(
                                    (sum, value) => sum + value,
                                    0
                                ) / departmentPackages.length
                            ).toFixed(2)
                        )
                        : 0,
            };
        });

        return res.status(200).json({
            success: true,
            data: {
                totalStudents,
                placedStudents,
                unplacedStudents,
                placementPercentage:
                    totalStudents > 0
                        ? Number(
                            ((placedStudents / totalStudents) * 100).toFixed(2)
                        )
                        : 0,
                averagePackage:
                    packages.length > 0
                        ? Number((totalPackage / packages.length).toFixed(2))
                        : 0,
                highestPackage:
                    packages.length > 0 ? Math.max(...packages) : 0,
                lowestPackage:
                    packages.length > 0 ? Math.min(...packages) : 0,
                upcomingDrives,
                ongoingDrives,
                departmentSummaries,
            },
        });
    } catch (error) {
        next(error);
    }
};

const getDepartmentOverview = async (req, res, next) => {
    try {
        const departmentId = Number(req.params.departmentId);

        if (
            !Number.isInteger(departmentId) ||
            departmentId <= 0
        ) {
            return res.status(400).json({
                success: false,
                message: "Invalid department ID",
            });
        }

        const department = await prisma.department.findUnique({
            where: { id: departmentId },
            select: {
                id: true,
                name: true,
                code: true,
                students: {
                    where: {
                        user: {
                            is: {
                                isActive: true,
                            },
                        },
                    },
                    select: {
                        id: true,
                        selections: {
                            where: {
                                isVoided: false,
                                status: {
                                    in: PLACED_STATUSES,
                                },
                            },
                            orderBy: {
                                id: "asc",
                            },
                            select: {
                                status: true,
                                packageLPA: true,
                                studentId: true,
                            },
                        },
                    },
                },
            },
        });

        if (!department) {
            return res.status(404).json({
                success: false,
                message: "Department not found",
            });
        }

        const totalStudents = department.students.length;

        // Select at most one qualifying selection per student.
        const placedSelections = department.students
            .map((student) => student.selections[0])
            .filter(Boolean);

        const placedStudents = placedSelections.length;
        const unplacedStudents = totalStudents - placedStudents;

        const packages = placedSelections.map(
            (selection) => selection.packageLPA
        );

        const averagePackage = packages.length
            ? packages.reduce((sum, value) => sum + value, 0) /
            packages.length
            : 0;

        return res.status(200).json({
            success: true,
            data: {
                department: {
                    id: department.id,
                    name: department.name,
                    code: department.code,
                },
                totalStudents,
                placedStudents,
                unplacedStudents,
                placementPercentage:
                    totalStudents > 0
                        ? Number(
                            ((placedStudents / totalStudents) * 100).toFixed(2)
                        )
                        : 0,
                averagePackage: Number(averagePackage.toFixed(2)),
                highestPackage:
                    packages.length ? Math.max(...packages) : 0,
                lowestPackage:
                    packages.length ? Math.min(...packages) : 0,
            },
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getOverview,
    getDepartmentOverview,
};
