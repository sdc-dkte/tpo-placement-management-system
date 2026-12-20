
const prisma = require("../prismaClient");
const ValidationError = require("../utils/ValidationError");

const PLACED_SELECTION_STATUSES = ["SELECTED", "OFFER_ACCEPTED"];

/**
 * Build Prisma filters.
 */
const buildStudentReportWhere = (filters) => {
  const { search, department, batch, company, placementStatus } = filters;

  const queryParams = {
    search,
    department,
    batch,
    company,
    placementStatus,
  };

  for (const [key, value] of Object.entries(queryParams)) {
    if (value !== undefined && typeof value !== "string") {
      throw new ValidationError(`${key} must be a string`);
    }
  }

  const where = {
    AND: [],
  };

  // 1. Search by name, PRN or company.
  if (search?.trim()) {
    const searchValue = search.trim();

    where.AND.push({
      OR: [
        {
          user: {
            name: {
              contains: searchValue,
              mode: "insensitive",
            },
          },
        },
        {
          PRN: {
            contains: searchValue,
            mode: "insensitive",
          },
        },
        {
          selections: {
            some: {
              isVoided: false,
              drive: {
                company: {
                  name: {
                    contains: searchValue,
                    mode: "insensitive",
                  },
                },
              },
            },
          },
        },
      ],
    });
  }

  // 2. Department filter.
  if (department) {
    where.AND.push({
      department: {
        name: {
          equals: department,
          mode: "insensitive",
        },
      },
    });
  }

  // 3. Batch filter.
  if (batch && batch !== "ALL") {
    const match = batch.match(/^(\d{4})-(\d{2})$/);

    if (!match) {
      throw new ValidationError(
        "Invalid batch format. Use YYYY-YY, e.g. 2026-27"
      );
    }

    const startYear = Number(match[1]);
    const endYear = Number(
      `${String(startYear).slice(0, 2)}${match[2]}`
    );

    if (endYear !== startYear + 1) {
      throw new ValidationError("Invalid academic year range");
    }

    where.AND.push({
      graduationYear: endYear,
    });
  }

  // 4. Company filter.
  if (company && company !== "ALL") {
    where.AND.push({
      selections: {
        some: {
          isVoided: false,
          drive: {
            company: {
              name: {
                equals: company,
                mode: "insensitive",
              },
            },
          },
        },
      },
    });
  }

  // 5. Placement status filter.
  if (placementStatus) {
    const status = placementStatus.toUpperCase();

    if (!["PLACED", "NOT_PLACED"].includes(status)) {
      throw new ValidationError(
        "Invalid placement status. Use PLACED or NOT_PLACED."
      );
    }

    if (status === "PLACED") {
      where.AND.push({
        selections: {
          some: {
            isVoided: false,
            status: {
              in: PLACED_SELECTION_STATUSES,
            },
          },
        },
      });
    } else {
      // A student is NOT_PLACED only when no active placed
      // selection exists, regardless of declined selections.
      where.AND.push({
        selections: {
          none: {
            isVoided: false,
            status: {
              in: PLACED_SELECTION_STATUSES,
            },
          },
        },
      });
    }
  }

  return where;
};

const getSelectionPriority = (status) => {
  const priority = {
    OFFER_ACCEPTED: 1,
    SELECTED: 2,
    OFFER_DECLINED: 3,
  };

  return priority[status] ?? 4;
};

const sortSelections = (selections = []) => {
  return [...selections].sort((a, b) => {
    // 1. Prefer accepted offers, then selected, then declined.
    const priorityDifference =
      getSelectionPriority(a.status) -
      getSelectionPriority(b.status);

    if (priorityDifference !== 0) {
      return priorityDifference;
    }

    // 2. For equal statuses, prefer the latest selection.
    const dateDifference =
      new Date(b.selectedAt).getTime() -
      new Date(a.selectedAt).getTime();

    if (dateDifference !== 0) {
      return dateDifference;
    }

    // 3. Final stable tie-breaker.
    return b.id - a.id;
  });
};
/**
 * Find the company-specific selection when a company filter is active.
 * Otherwise, return the highest-priority selection.
 */
const getDisplaySelection = (selections, company) => {
  const sortedSelections = sortSelections(selections);

  if (!company || company === "ALL") {
    return sortedSelections[0] ?? null;
  }

  const matchingSelections = sortedSelections.filter(
    (selection) =>
      selection.drive?.company?.name?.toLowerCase() ===
      company.trim().toLowerCase()
  );

  return matchingSelections[0] ?? null;
};

/**
 * Format student report data.
 */
const formatStudentReport = (students, filters = {}) => {
  return students.map((data) => {
    const activeSelections = data.selections ?? [];

    // Placement status is based on ALL active selections.
    const isPlaced = activeSelections.some(
      (selection) =>
        PLACED_SELECTION_STATUSES.includes(selection.status)
    );

    // Display selection respects the company filter.
    const selection = getDisplaySelection(
      activeSelections,
      filters.company
    );

    return {
      id: data.id,
      name: data.user.name,
      PRN: data.PRN,
      department: data.department.name,
      batch: `${data.graduationYear - 1}-${String(
        data.graduationYear
      ).slice(-2)}`,
      placementStatus: isPlaced ? "PLACED" : "NOT_PLACED",
      company: selection?.drive?.company?.name ?? null,
      packageLPA: selection?.packageLPA ?? null,
      offerStatus: selection?.status ?? null,
    };
  });
};

// Common student query.
const studentInclude = {
  user: {
    select: {
      name: true,
    },
  },
  department: {
    select: {
      name: true,
    },
  },
  selections: {
    where: {
      isVoided: false,
    },
    include: {
      drive: {
        include: {
          company: {
            select: {
              name: true,
            },
          },
        },
      },
    },
  },
};

// Fetch all matching students (used by exports).
const getStudentReport = async (filters) => {
  const where = buildStudentReportWhere(filters);

  const batchSize = 500;
  let skip = 0;

  const allStudents = [];

  while (true) {
    const students = await prisma.student.findMany({
      where,
      include: studentInclude,
      orderBy: {
        PRN: "asc",
      },
      skip,
      take: batchSize,
    });

    if (students.length === 0) {
      break;
    }

    allStudents.push(...formatStudentReport(students, filters));

    skip += batchSize;

    if (students.length < batchSize) {
      break;
    }
  }

  return allStudents;
};

// Fetch paginated students (used by dashboard).
const getPaginatedStudentReport = async (filters, page, limit) => {
  const where = buildStudentReportWhere(filters);

  const parsedPage = page === undefined ? 1 : Number(page);
  const parsedLimit = limit === undefined ? 10 : Number(limit);

  if (!Number.isInteger(parsedPage) || parsedPage < 1) {
    throw new ValidationError("Page must be a positive integer");
  }

  if (
    !Number.isInteger(parsedLimit) ||
    parsedLimit < 1 ||
    parsedLimit > 100
  ) {
    throw new ValidationError("Limit must be an integer between 1 and 100");
  }

  const skip = (parsedPage - 1) * parsedLimit;

  const [students, totalStudents] = await Promise.all([
    prisma.student.findMany({
      where,
      include: studentInclude,
      orderBy: {
        PRN: "asc",
      },
      skip,
      take: parsedLimit,
    }),

    prisma.student.count({
      where,
    }),
  ]);

  return {
    data: formatStudentReport(students, filters),
    total: totalStudents,
    page: parsedPage,
    limit: parsedLimit,
    totalPages: Math.ceil(totalStudents / parsedLimit),
  };
};

module.exports = {
  getStudentReport,
  getPaginatedStudentReport,
};
