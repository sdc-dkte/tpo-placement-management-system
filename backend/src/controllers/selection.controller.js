const prisma = require("../prismaClient");
const { createOfficialSelection } = require("../services/selection.service");

const {
  evaluateStudentEligibility
} = require("../services/eligibility.service");

const { createAuditLog } = require("../services/auditLog.service");

// V1 is a direct-selection workflow: the TPO verifies the outcome outside the portal and records it here.
// Nothing in this file reads or writes DriveParticipation or PlacementStatusHistory.

// Accept only real positive integers (number, or a string of digits).
const validId = value =>
  (typeof value === "number" ||
    (typeof value === "string" && /^\d+$/.test(value))) &&
  Number.isSafeInteger(Number(value)) &&
  Number(value) > 0;

// packageLPA must be a JSON number or a plain decimal string.
// Returns the number, or null when invalid.
const parsePackageLPA = value => {
  const text = typeof value === "string" ? value.trim() : "";
  const parsed =
    typeof value === "number"
      ? value
      : /^\d+(\.\d+)?$/.test(text)
        ? Number(text)
        : NaN;

  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};

const error = (res, status, code, message, details) =>
  res.status(status).json({
    success: false,
    error: {
      code,
      message,
      ...(details ? { details } : {}),
    },
    message,
  });

const failWith = (code, extra) =>
  Object.assign(new Error(code), { code, ...extra });

const OFFER_STATUSES = [
  "SELECTED",
  "OFFER_ACCEPTED",
  "OFFER_DECLINED",
];

const NEXT_OFFER_STATUSES = {
  SELECTED: ["OFFER_ACCEPTED", "OFFER_DECLINED"],
  OFFER_ACCEPTED: [],
  OFFER_DECLINED: [],
};

const CORRECTION_ACTIONS = ["UPDATE", "VOID"];

const CORRECTION_REASON_CODES = [
  "RECRUITER_CONFIRMED_CORRECTION",
  "DATA_ENTRY_ERROR",
  "OTHER",
];

const CORRECTION_FIELDS = ["status", "packageLPA"];

const studentSummary = {
  id: true,
  PRN: true,
  graduationYear: true,
  user: {
    select: {
      name: true,
    },
  },
  department: {
    select: {
      id: true,
      name: true,
      code: true,
    },
  },
};

const toSelectionSummary = selection => ({
  selectionId: selection.id,
  studentId: selection.studentId,
  driveId: selection.driveId,
  status: selection.status,
  packageLPA: selection.packageLPA,
  selectedAt: selection.selectedAt,
  version: selection.version,
});

async function createSelection(req, res) {
  const studentId = validId(req.body?.studentId)
    ? Number(req.body.studentId)
    : NaN;

  const driveId = validId(req.body?.driveId)
    ? Number(req.body.driveId)
    : NaN;

  const packageLPA = parsePackageLPA(req.body?.packageLPA);

  if (!validId(studentId) || !validId(driveId)) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      "studentId and driveId must be positive integers."
    );
  }

  if (packageLPA === null) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      "packageLPA is required and must be a positive number.",
      [
        {
          field: "packageLPA",
          message: "Send a number greater than 0, for example 12.5.",
        },
      ]
    );
  }

  try {
    const [student, drive] = await Promise.all([
      prisma.student.findUnique({
        where: { id: studentId },
        select: {
          id: true,
          user: {
            select: {
              isActive: true,
            },
          },
        },
      }),

      prisma.placementDrive.findUnique({
        where: { id: driveId },
        include: {
          company: {
            select: {
              id: true,
              name: true,
              isActive: true,
            },
          },
          jobRole: {
            select: {
              id: true,
              title: true,
              companyId: true,
            },
          },
        },
      }),
    ]);

    if (!student) {
      return error(
        res,
        404,
        "STUDENT_NOT_FOUND",
        "Student not found."
      );
    }

    if (!drive) {
      return error(
        res,
        404,
        "DRIVE_NOT_FOUND",
        "Placement drive not found."
      );
    }

    if (!student.user?.isActive) {
      return error(
        res,
        422,
        "STUDENT_INACTIVE",
        "Inactive students cannot be selected."
      );
    }

    if (drive.status === "CANCELLED") {
      return error(
        res,
        422,
        "DRIVE_CLOSED",
        "Cannot create a selection for a cancelled drive."
      );
    }

    if (!drive.company?.isActive) {
      return error(
        res,
        422,
        "COMPANY_INACTIVE",
        "The drive's company is inactive."
      );
    }

    if (!drive.jobRole || drive.jobRole.companyId !== drive.companyId) {
      return error(
        res,
        422,
        "JOB_ROLE_COMPANY_MISMATCH",
        "The drive job role must belong to the same company as the drive."
      );
    }

    const created = await prisma.$transaction(tx =>
      createOfficialSelection(tx, {
        studentId,
        driveId,
        packageLPA,
        userId: req.user.id,
        ipAddress: req.ip,
      })
    );

    return res.status(201).json({
      success: true,
      message: "Student selection recorded successfully",
      data: toSelectionSummary(created),
    });
  } catch (e) {
    if (
      e.code === "P2002" ||
      e.code === "OFFICIAL_SELECTION_EXISTS"
    ) {
      return error(
        res,
        409,
        "OFFICIAL_SELECTION_EXISTS",
        "Student already has an official placement record."
      );
    }

    if (e.code === "STUDENT_INACTIVE") {
      return error(
        res,
        422,
        "STUDENT_INACTIVE",
        "Inactive students cannot be selected."
      );
    }

    if (e.code === "NOT_ELIGIBLE") {
      return error(
        res,
        422,
        "NOT_ELIGIBLE",
        "Student does not currently meet this drive's eligibility criteria.",
        (e.reasons || []).map(reason => ({
          field: "eligibility",
          message: reason,
        }))
      );
    }

    if (e.code === "P2003" || e.code === "P2025") {
      return error(
        res,
        404,
        "RELATED_RECORD_NOT_FOUND",
        "Student or drive was not found."
      );
    }

    if (e.code === "DRIVE_CLOSED") {
      return error(
        res,
        422,
        "DRIVE_CLOSED",
        "Cannot create a selection for a cancelled drive."
      );
    }

    if (e.code === "COMPANY_INACTIVE") {
      return error(
        res,
        422,
        "COMPANY_INACTIVE",
        "The drive's company is inactive."
      );
    }

    if (e.code === "JOB_ROLE_COMPANY_MISMATCH") {
      return error(
        res,
        422,
        "JOB_ROLE_COMPANY_MISMATCH",
        "The drive job role must belong to the same company as the drive."
      );
    }

    console.error("createSelection:", e);

    return error(
      res,
      500,
      "INTERNAL_ERROR",
      "Failed to record selection."
    );
  }
}

const PRN_REGEX = /^\d{2}[A-Z]{2,4}\d{3,4}$/;
const MAX_BULK_SIZE = 100;

async function bulkCreateSelections(req, res) {
  const driveId = validId(req.body?.driveId)
    ? Number(req.body.driveId)
    : NaN;

  const packageLPA = parsePackageLPA(req.body?.packageLPA);
  const prns = req.body?.prns;

  if (!validId(driveId)) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      "driveId must be a positive integer."
    );
  }

  if (packageLPA === null) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      "packageLPA must be a positive number."
    );
  }

  if (!Array.isArray(prns) || prns.length === 0) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      "prns must be a non-empty array."
    );
  }

  if (prns.length > MAX_BULK_SIZE) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      `A maximum of ${MAX_BULK_SIZE} PRNs is allowed.`
    );
  }

  if (prns.some(prn => typeof prn !== "string")) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      "Every PRN must be a string."
    );
  }

  try {
    const drive = await prisma.placementDrive.findUnique({
      where: { id: driveId },
      include: {
        company: {
          select: {
            id: true,
            isActive: true,
          },
        },
        jobRole: {
          select: {
            id: true,
            companyId: true,
          },
        },
      },
    });

    if (!drive) {
      return error(
        res,
        404,
        "DRIVE_NOT_FOUND",
        "Placement drive not found."
      );
    }

    if (drive.status === "CANCELLED") {
      return error(
        res,
        422,
        "DRIVE_CLOSED",
        "Cannot create selections for a cancelled drive."
      );
    }

    if (!drive.company?.isActive) {
      return error(
        res,
        422,
        "COMPANY_INACTIVE",
        "The drive's company is inactive."
      );
    }

    if (!drive.jobRole || drive.jobRole.companyId !== drive.companyId) {
      return error(
        res,
        422,
        "JOB_ROLE_COMPANY_MISMATCH",
        "The drive job role must belong to the same company as the drive."
      );
    }

    const seenPRNs = new Set();
    const results = [];

    for (const rawPRN of prns) {
      const prn = rawPRN.trim().toUpperCase();

      if (!PRN_REGEX.test(prn)) {
        results.push({
          prn: rawPRN,
          status: "FAILED",
          code: "INVALID_PRN_FORMAT",
          message: "PRN must contain 2 digits, 2 to 4 uppercase letters, and 3 to 4 digits.",
        });
        continue;
      }

      if (seenPRNs.has(prn)) {
        results.push({
          prn,
          status: "SKIPPED",
          code: "DUPLICATE_IN_REQUEST",
          message:
            "This PRN has already appeared in the request.",
        });
        continue;
      }

      seenPRNs.add(prn);

      try {
        const student = await prisma.student.findUnique({
          where: { PRN: prn },
          select: { id: true },
        });

        if (!student) {
          results.push({
            prn,
            status: "FAILED",
            code: "STUDENT_NOT_FOUND",
            message: "No student found for this PRN.",
          });
          continue;
        }

        const created = await prisma.$transaction(tx =>
          createOfficialSelection(tx, {
            studentId: student.id,
            driveId,
            packageLPA,
            userId: req.user.id,
            ipAddress: req.ip,
          })
        );

        results.push({
          prn,
          status: "SUCCESS",
          selectionId: created.id,
        });
      } catch (e) {
        const bulkFailures = {
          STUDENT_INACTIVE: ["STUDENT_INACTIVE", "Inactive students cannot be selected."],
          DRIVE_CLOSED: ["DRIVE_CLOSED", "Cannot create selections for a cancelled drive."],
          COMPANY_INACTIVE: ["COMPANY_INACTIVE", "The drive's company is inactive."],
          JOB_ROLE_COMPANY_MISMATCH: ["JOB_ROLE_COMPANY_MISMATCH", "The drive job role must belong to the same company as the drive."],
        };

        if (
          e.code === "P2002" ||
          e.code === "OFFICIAL_SELECTION_EXISTS"
        ) {
          results.push({
            prn,
            status: "SKIPPED",
            code: "ALREADY_SELECTED",
            message:
              "Student already has an official selection.",
          });
        } else if (bulkFailures[e.code]) {
          const [code, message] = bulkFailures[e.code];
          results.push({ prn, status: "FAILED", code, message });
        } else if (e.code === "NOT_ELIGIBLE") {
          results.push({
            prn,
            status: "FAILED",
            code: "NOT_ELIGIBLE",
            message:
              "Student does not meet the drive eligibility criteria.",
            reasons: e.reasons || [],
          });
        } else if (
          e.code === "P2025" ||
          e.code === "P2003"
        ) {
          results.push({
            prn,
            status: "FAILED",
            code: "RELATED_RECORD_NOT_FOUND",
            message:
              "A related student or drive record was not found.",
          });
        } else {
          console.error(
            `bulkCreateSelections (${prn}):`,
            e
          );

          results.push({
            prn,
            status: "FAILED",
            code: "INTERNAL_ERROR",
            message:
              "Failed to record this student's selection.",
          });
        }
      }
    }

    const successful = results.filter(
      r => r.status === "SUCCESS"
    ).length;

    const failed = results.filter(
      r => r.status === "FAILED"
    ).length;

    const skipped = results.filter(
      r => r.status === "SKIPPED"
    ).length;

    return res.status(200).json({
      success: true,
      message: "Bulk selection processing completed.",
      data: {
        total: results.length,
        successful,
        failed,
        skipped,
        results,
      },
    });
  } catch (e) {
    console.error("bulkCreateSelections:", e);

    return error(
      res,
      500,
      "INTERNAL_ERROR",
      "Failed to process bulk selections."
    );
  }
}

async function previewSelections(req, res) {
  try {
    const driveId = validId(req.body?.driveId)
      ? Number(req.body.driveId)
      : NaN;

    const packageLPA = parsePackageLPA(req.body?.packageLPA);
    const prns = req.body?.prns;

    // 1. Validate driveId
    if (!validId(driveId)) {
      return error(res, 400, "VALIDATION_ERROR",
        "driveId must be a positive integer.");
    }

    // 2. Validate packageLPA
    if (packageLPA === null) {
      return error(res, 400, "VALIDATION_ERROR",
        "packageLPA must be a positive number.");
    }

    // 3. Validate PRN array
    if (!Array.isArray(prns) || prns.length === 0) {
      return error(res, 400, "VALIDATION_ERROR",
        "prns must be a non-empty array.");
    }

    // 4. Enforce maximum bulk size
    if (prns.length > MAX_BULK_SIZE) {
      return error(res, 400, "VALIDATION_ERROR",
        `A maximum of ${MAX_BULK_SIZE} PRNs is allowed.`);
    }

    // 5. Validate PRN types
    if (!prns.every(prn => typeof prn === "string")) {
      return error(res, 400, "VALIDATION_ERROR",
        "Every PRN must be a string.");
    }

    // 6. Fetch drive and eligibility configuration
    const drive = await prisma.placementDrive.findUnique({
      where: { id: driveId },
      include: {
        eligibilityCriteria: true,
        eligibleBranches: {
          select: { departmentId: true },
        },
        eligibleYears: {
          select: { graduationYear: true },
        },
        company: {
          select: { id: true, isActive: true },
        },
        jobRole: {
          select: { id: true, companyId: true },
        },
      },
    });

    // 7. Drive must exist
    if (!drive) {
      return error(res, 404, "DRIVE_NOT_FOUND",
        "Placement drive not found.");
    }

    // 8. Cancelled drives cannot be used
    if (drive.status === "CANCELLED") {
      return error(res, 422, "DRIVE_CLOSED",
        "Cannot preview selections for a cancelled drive.");
    }

    // 9. Company must be active
    if (!drive.company?.isActive) {
      return error(res, 422, "COMPANY_INACTIVE",
        "The company associated with this drive is inactive.");
    }

    // 10. Validate job role relationship
    if (
      !drive.jobRole ||
      drive.jobRole.companyId !== drive.company.id
    ) {
      return error(res, 422, "JOB_ROLE_COMPANY_MISMATCH",
        "The job role does not belong to the drive's company.");
    }

    // 11. Prepare result collections
    const results = [];
    const seenPRNs = new Set();

    // 12. Normalize and collect unique valid PRNs
    const uniquePRNs = [
      ...new Set(
        prns
          .map(prn => prn.trim().toUpperCase())
          .filter(prn => PRN_REGEX.test(prn))
      ),
    ];

    // 13. Fetch all requested students in one database query
    const students = await prisma.student.findMany({
      where: {
        PRN: {
          in: uniquePRNs,
        },
      },
      include: {
        user: {
          select: {
            isActive: true,
          },
        },
        selections: {
          where: {
            isVoided: false,
          },
          select: {
            id: true,
            driveId: true,
            status: true,
            isVoided: true,
          },
        },
      },
    });

    // 14. Create PRN-to-student lookup map
    const studentsByPRN = new Map(
      students.map(student => [student.PRN, student])
    );

    const studentIds = students.map(student => student.id);
    const activeExceptions = studentIds.length
      ? await prisma.driveEligibilityException.findMany({
        where: {
          driveId,
          studentId: { in: studentIds },
          isActive: true,
        },
        select: { studentId: true },
      })
      : [];
    const exceptionStudentIds = new Set(
      activeExceptions.map(exception => exception.studentId)
    );

    // 15. Prepare eligibility inputs once
    const eligibleBranchIds = drive.eligibleBranches.map(
      branch => branch.departmentId
    );

    const eligibleYears = drive.eligibleYears.map(
      year => year.graduationYear
    );

    // 16. Process each PRN independently
    for (const rawPRN of prns) {
      const prn = rawPRN.trim().toUpperCase();

      // Invalid PRN format
      if (!PRN_REGEX.test(prn)) {
        results.push({
          prn: rawPRN,
          outcome: "BLOCKED",
          reason: "INVALID_PRN_FORMAT",
          message: "PRN must contain 2 digits, 2 to 4 uppercase letters, and 3 to 4 digits.",
        });
        continue;
      }

      // Duplicate PRN in request
      if (seenPRNs.has(prn)) {
        results.push({
          prn,
          outcome: "SKIPPED",
          reason: "DUPLICATE_IN_REQUEST",
          message: "This PRN was already included in the request.",
        });
        continue;
      }

      seenPRNs.add(prn);

      // 17. Retrieve student from lookup map
      const student = studentsByPRN.get(prn);

      // Student does not exist
      if (!student) {
        results.push({
          prn,
          outcome: "BLOCKED",
          reason: "STUDENT_NOT_FOUND",
          message: "No student found with this PRN.",
        });
        continue;
      }

      // 18. Student must be active
      if (!student.user?.isActive) {
        results.push({
          prn,
          outcome: "BLOCKED",
          reason: "STUDENT_INACTIVE",
          message: "Student account is inactive.",
        });
        continue;
      }

      // 19. Check existing active selection
      const existingSelection = student.selections[0];

      if (existingSelection && existingSelection.driveId === driveId) {
        results.push({
          prn,
          outcome: "SKIPPED",
          reason: "ALREADY_SELECTED_SAME_DRIVE",
          message: "Student is already selected for this drive.",
        });
        continue;
      }

      if (existingSelection && existingSelection.driveId !== driveId) {
        results.push({
          prn,
          outcome: "BLOCKED",
          reason: "ALREADY_SELECTED_OTHER_DRIVE",
          message: "Student already has an active selection for another drive.",
        });
        continue;
      }

      const isExceptionApproved = exceptionStudentIds.has(student.id);

      // 20. Evaluate eligibility
      const evaluation = evaluateStudentEligibility(
        student,
        drive.eligibilityCriteria,
        eligibleBranchIds,
        eligibleYears,
        isExceptionApproved
      );

      if (!evaluation.isEligible) {
        results.push({
          prn,
          outcome: "BLOCKED",
          reason: "NOT_ELIGIBLE",
          reasons: evaluation.reasons,
          message: "Student does not meet the drive eligibility criteria.",
        });
        continue;
      }

      // 22. Student is eligible
      results.push({
        prn,
        outcome: "READY",
        reason: "ELIGIBLE",
        message: evaluation.isExceptionApproved
          ? "Student is eligible via an approved TPO exception."
          : "Student is eligible for selection.",
      });
    }

    // 23. Calculate summary
    const summary = {
      total: results.length,
      ready: results.filter(result => result.outcome === "READY").length,
      blocked: results.filter(result => result.outcome === "BLOCKED").length,
      skipped: results.filter(result => result.outcome === "SKIPPED").length,
    };

    // 24. Return preview without database writes
    return res.status(200).json({
      success: true,
      message: "Selection preview completed.",
      data: {
        driveId,
        packageLPA,
        summary,
        results,
      },
    });

  } catch (err) {
    console.error("Selection preview error:", err);

    return error(
      res,
      500,
      "INTERNAL_ERROR",
      "An unexpected error occurred while previewing selections."
    );
  }
}

async function listSelections(req, res) {
  try {
    const page = Number(req.query.page ?? 1);
    const limit = Number(req.query.limit ?? 20);

    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      return error(
        res,
        400,
        "VALIDATION_ERROR",
        "page must be positive and limit must be between 1 and 100."
      );
    }

    const where = { isVoided: false };

    if (req.query.departmentId !== undefined) {
      if (!validId(req.query.departmentId)) {
        return error(res, 400, "VALIDATION_ERROR", "Invalid departmentId.");
      }

      where.student = {
        ...(where.student || {}),
        departmentId: Number(req.query.departmentId),
      };
    }

    if (req.query.graduationYear !== undefined) {
      const year = Number(req.query.graduationYear);

      if (
        !validId(req.query.graduationYear) ||
        year < 1900 ||
        year > 2200
      ) {
        return error(res, 400, "VALIDATION_ERROR", "Invalid graduationYear.");
      }

      where.student = {
        ...(where.student || {}),
        graduationYear: year,
      };
    }

    if (req.query.companyId !== undefined) {
      if (!validId(req.query.companyId)) {
        return error(res, 400, "VALIDATION_ERROR", "Invalid companyId.");
      }

      where.drive = {
        ...(where.drive || {}),
        companyId: Number(req.query.companyId),
      };
    }

    if (req.query.driveId !== undefined) {
      if (!validId(req.query.driveId)) {
        return error(res, 400, "VALIDATION_ERROR", "Invalid driveId.");
      }

      where.driveId = Number(req.query.driveId);
    }

    if (req.query.status !== undefined) {
      if (!OFFER_STATUSES.includes(req.query.status)) {
        return error(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid status.",
          [
            {
              field: "status",
              message: `Allowed values: ${OFFER_STATUSES.join(", ")}.`,
            },
          ]
        );
      }

      where.status = req.query.status;
    }

    if (req.query.search !== undefined) {
      if (typeof req.query.search !== "string") {
        return error(res, 400, "VALIDATION_ERROR", "search must be a string.");
      }

      const term = req.query.search.trim();

      if (term) {
        where.OR = [
          {
            student: {
              PRN: {
                contains: term,
                mode: "insensitive",
              },
            },
          },
          {
            student: {
              user: {
                name: {
                  contains: term,
                  mode: "insensitive",
                },
              },
            },
          },
          {
            drive: {
              company: {
                name: {
                  contains: term,
                  mode: "insensitive",
                },
              },
            },
          },
          {
            drive: {
              jobRole: {
                title: {
                  contains: term,
                  mode: "insensitive",
                },
              },
            },
          },
        ];
      }
    }

    const sortBy = req.query.sortBy || "selectedAt";
    const sortOrder = req.query.sortOrder || "desc";

    const sortMap = {
      selectedAt: { selectedAt: sortOrder },
      packageLPA: { packageLPA: sortOrder },
      status: { status: sortOrder },
      department: {
        student: {
          department: {
            name: sortOrder,
          },
        },
      },
      graduationYear: {
        student: {
          graduationYear: sortOrder,
        },
      },
      academicYear: {
        student: {
          graduationYear: sortOrder,
        },
      },
      company: {
        drive: {
          company: {
            name: sortOrder,
          },
        },
      },
      studentName: {
        student: {
          user: {
            name: sortOrder,
          },
        },
      },
    };

    if (
      !Object.prototype.hasOwnProperty.call(sortMap, sortBy) ||
      !["asc", "desc"].includes(sortOrder)
    ) {
      return error(
        res,
        400,
        "VALIDATION_ERROR",
        "Invalid sortBy or sortOrder.",
        [
          {
            field: "sortBy",
            message: `Allowed values: ${Object.keys(sortMap).join(", ")}.`,
          },
        ]
      );
    }

    const [rows, total] = await Promise.all([
      prisma.studentSelection.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: [
          sortMap[sortBy],
          { id: "desc" },
        ],
        include: {
          student: {
            select: studentSummary,
          },
          drive: {
            include: {
              company: {
                select: {
                  id: true,
                  name: true,
                },
              },
              jobRole: {
                select: {
                  id: true,
                  title: true,
                },
              },
            },
          },
        },
      }),

      prisma.studentSelection.count({ where }),
    ]);

    const data = rows.map(s => ({
      selectionId: s.id,
      isVoided: s.isVoided,
      version: s.version,
      studentId: s.studentId,
      driveId: s.driveId,
      PRN: s.student.PRN,
      studentName: s.student.user.name,
      department: s.student.department,
      graduationYear: s.student.graduationYear,
      company: s.drive.company.name,
      companyId: s.drive.company.id,
      jobRole: s.drive.jobRole?.title ?? null,
      packageLPA: s.packageLPA,
      status: s.status,
      selectedAt: s.selectedAt,
    }));

    return res.json({
      success: true,
      data,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (e) {
    console.error("listSelections:", e);

    return error(
      res,
      500,
      "INTERNAL_ERROR",
      "Failed to fetch selections."
    );
  }
}


async function getSelection(req, res) {
  try {
    if (!validId(req.params.selectionId)) {
      return error(
        res,
        400,
        "VALIDATION_ERROR",
        "Invalid selectionId."
      );
    }

    const s = await prisma.studentSelection.findUnique({
      where: {
        id: Number(req.params.selectionId),
      },
      include: {
        student: {
          select: {
            ...studentSummary,
            user: {
              select: {
                name: true,
                email: true,
              },
            },
          },
        },
        drive: {
          include: {
            company: {
              select: {
                id: true,
                name: true,
                website: true,
              },
            },
            jobRole: {
              select: {
                id: true,
                title: true,
                description: true,
                domain: true,
              },
            },
          },
        },
        correctionHistory: {
          orderBy: {
            createdAt: "desc",
          },
          include: {
            performedBy: {
              select: {
                id: true,
                name: true,
              },
            },
          },
        },
      },
    });

    if (!s) {
      return error(
        res,
        404,
        "SELECTION_NOT_FOUND",
        "Selection not found."
      );
    }

    return res.json({
      success: true,
      data: {
        selectionId: s.id,
        isVoided: s.isVoided,
        version: s.version,
        studentId: s.studentId,
        driveId: s.driveId,
        PRN: s.student.PRN,
        studentName: s.student.user.name,
        studentEmail: s.student.user.email,
        department: s.student.department,
        graduationYear: s.student.graduationYear,
        company: s.drive.company,
        jobRole: s.drive.jobRole,
        packageLPA: s.packageLPA,
        status: s.status,
        selectedAt: s.selectedAt,
        drive: {
          id: s.drive.id,
          title: s.drive.title,
          driveDate: s.drive.driveDate,
          status: s.drive.status,
        },
        correctionHistory: s.correctionHistory.map(record => ({
          id: record.id,
          action: record.action,
          reasonCode: record.reasonCode,
          reasonDetails: record.reasonDetails,
          previousStatus: record.previousStatus,
          newStatus: record.newStatus,
          previousPackageLPA: record.previousPackageLPA,
          newPackageLPA: record.newPackageLPA,
          performedBy: record.performedBy,
          createdAt: record.createdAt,
        })),
      },
    });
  } catch (e) {
    console.error("getSelection:", e);

    return error(
      res,
      500,
      "INTERNAL_ERROR",
      "Failed to fetch selection."
    );
  }
}


async function updateSelectionStatus(req, res) {
  try {
    const id = Number(req.params.selectionId);
    const status = req.body?.status;

    if (
      !validId(req.params.selectionId) ||
      !OFFER_STATUSES.includes(status)
    ) {
      return error(
        res,
        400,
        "VALIDATION_ERROR",
        "A valid selectionId and status are required.",
        [
          {
            field: "status",
            message: `Allowed values: ${OFFER_STATUSES.join(", ")}.`,
          },
        ]
      );
    }

    const result = await prisma.$transaction(async tx => {
      const current = await tx.studentSelection.findUnique({
        where: { id },
      });

      if (!current) {
        return { notFound: true };
      }

      // Voided selections cannot use the normal offer-status endpoint.
      if (current.isVoided) {
        return { voided: true };
      }

      if (current.status === status) {
        return { data: current };
      }

      if (!NEXT_OFFER_STATUSES[current.status]?.includes(status)) {
        return {
          invalidTransition: true,
          currentStatus: current.status,
        };
      }

      // Compare-and-set, including the active-record condition.
      const swapped = await tx.studentSelection.updateMany({
        where: {
          id,
          status: current.status,
          isVoided: false,
          version: current.version,
        },
        data: {
          status,
          version: { increment: 1 },
        },
      });

      if (swapped.count === 0) {
        return { conflict: true };
      }

      return {
        data: await tx.studentSelection.findUnique({
          where: { id },
        }),
      };
    });

    if (result.notFound) {
      return error(
        res,
        404,
        "SELECTION_NOT_FOUND",
        "Selection not found."
      );
    }

    if (result.voided) {
      return error(
        res,
        409,
        "SELECTION_VOIDED",
        "Cannot update the offer status of a voided selection."
      );
    }

    if (result.invalidTransition) {
      return error(
        res,
        422,
        "INVALID_STATUS_TRANSITION",
        `Cannot change selection status from ${result.currentStatus} to ${status}.`
      );
    }

    if (result.conflict) {
      return error(
        res,
        409,
        "CONCURRENT_UPDATE",
        "The offer status was changed by someone else. Reload and try again."
      );
    }

    return res.json({
      success: true,
      message: "Offer status updated successfully",
      data: toSelectionSummary(result.data),
    });
  } catch (e) {
    console.error("updateSelectionStatus:", e);

    return error(
      res,
      500,
      "INTERNAL_ERROR",
      "Failed to update offer status."
    );
  }
}

async function getMySelection(req, res) {
  try {
    // The student is resolved from the verified JWT user; no studentId is read from the client.
    const student = await prisma.student.findUnique({
      where: {
        userId: req.user.id,
      },
      select: {
        id: true,
      },
    });

    if (!student) {
      return error(
        res,
        404,
        "STUDENT_NOT_FOUND",
        "Student profile not found."
      );
    }

    const s = await prisma.studentSelection.findFirst({
      where: {
        studentId: student.id,
        isVoided: false,
      },
      include: {
        drive: {
          include: {
            company: {
              select: {
                id: true,
                name: true,
                website: true,
              },
            },
            jobRole: {
              select: {
                id: true,
                title: true,
                domain: true,
              },
            },
          },
        },
      },
    });

    if (!s) {
      return res.json({
        success: true,
        data: null,
        message: "No official selection record found",
      });
    }

    return res.json({
      success: true,
      data: {
        selectionId: s.id,
        studentId: s.studentId,
        driveId: s.driveId,
        status: s.status,
        packageLPA: s.packageLPA,
        selectedAt: s.selectedAt,
        company: s.drive.company,
        jobRole: s.drive.jobRole,
        drive: {
          id: s.drive.id,
          title: s.drive.title,
          driveDate: s.drive.driveDate,
        },
      },
    });
  } catch (e) {
    console.error("getMySelection:", e);

    return error(
      res,
      500,
      "INTERNAL_ERROR",
      "Failed to fetch selection."
    );
  }
}


async function correctSelection(req, res) {
  const selectionId = validId(req.params.selectionId)
    ? Number(req.params.selectionId)
    : NaN;

  const body = req.body || {};

  const {
    action,
    reasonCode,
    reasonDetails,
    expectedVersion,
    status,
    packageLPA,
  } = body;

  if (!validId(selectionId)) {
    return error(res, 400, "VALIDATION_ERROR", "Invalid selectionId.");
  }

  if (!CORRECTION_ACTIONS.includes(action)) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      `action must be one of: ${CORRECTION_ACTIONS.join(", ")}.`
    );
  }

  if (!CORRECTION_REASON_CODES.includes(reasonCode)) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      `reasonCode must be one of: ${CORRECTION_REASON_CODES.join(", ")}.`
    );
  }

  if (
    !Number.isSafeInteger(expectedVersion) ||
    expectedVersion < 1
  ) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      "expectedVersion must be a positive integer."
    );
  }

  if (reasonCode === "OTHER") {
    if (
      typeof reasonDetails !== "string" ||
      !reasonDetails.trim()
    ) {
      return error(
        res,
        400,
        "VALIDATION_ERROR",
        "reasonDetails is required when reasonCode is OTHER."
      );
    }
  } else if (reasonDetails !== undefined && reasonDetails !== null) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      "reasonDetails is only allowed when reasonCode is OTHER."
    );
  }

  let updateData = {};

  if (action === "UPDATE") {
    const hasStatus = Object.prototype.hasOwnProperty.call(
      body,
      "status"
    );
    const hasPackageLPA = Object.prototype.hasOwnProperty.call(
      body,
      "packageLPA"
    );

    if (!hasStatus && !hasPackageLPA) {
      return error(
        res,
        400,
        "VALIDATION_ERROR",
        "UPDATE requires status, packageLPA, or both."
      );
    }

    if (hasStatus) {
      if (!OFFER_STATUSES.includes(status)) {
        return error(
          res,
          400,
          "VALIDATION_ERROR",
          "Invalid correction status."
        );
      }

      updateData.status = status;
    }

    if (hasPackageLPA) {
      const parsedPackage = parsePackageLPA(packageLPA);

      if (parsedPackage === null) {
        return error(
          res,
          400,
          "VALIDATION_ERROR",
          "packageLPA must be a positive number."
        );
      }

      updateData.packageLPA = parsedPackage;
    }
  } else {
    if (status !== undefined || packageLPA !== undefined) {
      return error(
        res,
        400,
        "VALIDATION_ERROR",
        "VOID does not accept status or packageLPA."
      );
    }
  }

  const allowedFields = [
    "action",
    "reasonCode",
    "reasonDetails",
    "expectedVersion",
    ...(action === "UPDATE" ? CORRECTION_FIELDS : []),
  ];

  const unexpectedFields = Object.keys(body).filter(
    field => !allowedFields.includes(field)
  );

  if (unexpectedFields.length > 0) {
    return error(
      res,
      400,
      "VALIDATION_ERROR",
      `Unsupported correction fields: ${unexpectedFields.join(", ")}.`
    );
  }

  try {
    const result = await prisma.$transaction(async tx => {
      const current = await tx.studentSelection.findUnique({
        where: { id: selectionId },
      });

      if (!current) return { notFound: true };
      if (current.isVoided) return { alreadyVoided: true };

      if (current.version !== expectedVersion) {
        return {
          conflict: true,
          currentVersion: current.version,
        };
      }

      if (
        action === "UPDATE" &&
        Object.entries(updateData).every(
          ([field, value]) => current[field] === value
        )
      ) {
        return { noChange: true };
      }

      const nextVersion = current.version + 1;

      const changed = await tx.studentSelection.updateMany({
        where: {
          id: selectionId,
          isVoided: false,
          version: expectedVersion,
        },
        data: {
          ...updateData,
          ...(action === "VOID" ? { isVoided: true } : {}),
          version: { increment: 1 },
        },
      });

      if (changed.count !== 1) {
        return { conflict: true };
      }

      await tx.studentSelectionCorrectionHistory.create({
        data: {
          selectionId,
          action,
          reasonCode,
          reasonDetails:
            reasonCode === "OTHER" ? reasonDetails.trim() : null,
          previousStatus: current.status,
          newStatus:
            action === "UPDATE"
              ? updateData.status ?? current.status
              : null,
          previousPackageLPA: current.packageLPA,
          newPackageLPA:
            action === "UPDATE"
              ? updateData.packageLPA ?? current.packageLPA
              : null,
          performedByUserId: req.user.id,
        },
      });

      const updated = await tx.studentSelection.findUnique({
        where: { id: selectionId },
      });

      if (action === "VOID") {
        await createAuditLog({
          userId: req.user.id,
          action: "REVOKE",
          entity: "StudentSelection",
          entityId: selectionId,
          description: `Revoked student selection ${selectionId}`,
          oldData: {
            studentId: current.studentId,
            driveId: current.driveId,
            status: current.status,
            packageLPA: current.packageLPA,
            isVoided: current.isVoided,
          },
          newData: {
            studentId: updated.studentId,
            driveId: updated.driveId,
            status: updated.status,
            packageLPA: updated.packageLPA,
            isVoided: updated.isVoided,
            reasonCode,
            reasonDetails:
              reasonCode === "OTHER" ? reasonDetails.trim() : null,
          },
          ipAddress: req.ip,
        }, tx);
      }

      return { data: updated };
    });

    if (result.notFound) {
      return error(
        res, 404, "SELECTION_NOT_FOUND", "Selection not found."
      );
    }

    if (result.alreadyVoided) {
      return error(
        res, 409, "SELECTION_VOIDED", "Selection is already voided."
      );
    }

    if (result.conflict) {
      return error(
        res,
        409,
        "STALE_SELECTION_VERSION",
        "This selection was changed by another user. Reload and try again.",
        result.currentVersion
          ? { currentVersion: result.currentVersion }
          : undefined
      );
    }

    if (result.noChange) {
      return error(
        res,
        422,
        "NO_CORRECTION_NEEDED",
        "The supplied values are identical to the current selection."
      );
    }

    return res.json({
      success: true,
      message:
        action === "VOID"
          ? "Selection voided successfully."
          : "Selection corrected successfully.",
      data: {
        ...toSelectionSummary(result.data),
        isVoided: result.data.isVoided,
        version: result.data.version,
      },
    });
  } catch (e) {
    console.error("correctSelection:", e);

    return error(
      res,
      500,
      "CORRECTION_FAILED",
      "Failed to correct selection. No changes were saved."
    );
  }
}


module.exports = {
  createSelection,
  bulkCreateSelections,
  previewSelections,
  listSelections,
  getSelection,
  updateSelectionStatus,
  correctSelection,
  getMySelection
};