
// A small in-memory stand-in for the Prisma client, used ONLY by unit tests.
// It is NOT PostgreSQL and does not reproduce real database locking or SQL semantics.
//
// DriveParticipation and PlacementStatusHistory are excluded from V1.
// Any attempt to access either model throws an error.

const tick = () => new Promise(resolve => setImmediate(resolve));

const clone = value =>
  JSON.parse(JSON.stringify(value), (key, v) =>
    typeof v === "string" && /^\d{4}-\d\d-\d\dT.*Z$/.test(v)
      ? new Date(v)
      : v
  );

class UniqueConstraintError extends Error {
  constructor() {
    super("Unique constraint failed");
    this.code = "P2002";
  }
}

const MODELS = [
  "student",
  "placementDrive",
  "studentSelection",
  "driveEligibilityException",
  "studentSelectionCorrectionHistory",
  "company",
  "user",
  "jobRole",
  "department",
];

const EXCLUDED_MODELS = [
  "driveParticipation",
  "placementStatusHistory",
];

// Do not enforce unique studentId on studentSelection.
// A voided selection can be followed by a replacement selection.

function createInMemoryPrisma(seed = {}) {
  const db = {
    tables: clone(seed),
    sequences: {},
    hooks: { createError: {} },
  };

  for (const name of MODELS) {
    db.tables[name] = db.tables[name] || [];

    if (name === "studentSelection") {
      db.tables[name] = db.tables[name].map(row => ({
        isVoided: false,
        version: 1,
        ...row,
      }));
    }

    db.sequences[name] = Math.max(
      0,
      ...db.tables[name].map(row => row.id || 0)
    );
  }

  const rows = name => db.tables[name];

  const findById = (name, id) =>
    rows(name).find(row => row.id === id) || null;

  function hydrate(name, row) {
    if (!row) return row;

    const out = { ...row };

    if (name === "student") {
      out.user = findById("user", row.userId);
      out.department = findById("department", row.departmentId);

      out.selections = rows("studentSelection")
        .filter(
          selection =>
            selection.studentId === row.id &&
            selection.isVoided !== true
        )
        .map(selection => ({
          id: selection.id,
          driveId: selection.driveId,
          status: selection.status,
          isVoided: selection.isVoided,
          version: selection.version,
        }));

      out.selection = out.selections[0] || null;
    }

    if (name === "placementDrive") {
      out.company = findById("company", row.companyId);

      out.jobRole = row.jobRoleId
        ? findById("jobRole", row.jobRoleId)
        : null;

      out.eligibilityCriteria =
        (db.tables.eligibilityCriteria || []).find(
          criteria => criteria.driveId === row.id
        ) || null;

      out.eligibleBranches =
        (db.tables.eligibleBranches || []).filter(
          branch => branch.driveId === row.id
        );

      out.eligibleYears =
        (db.tables.eligibleYears || []).filter(
          year => year.driveId === row.id
        );
    }

    if (name === "studentSelection") {
      out.student = hydrate(
        "student",
        findById("student", row.studentId)
      );

      out.drive = hydrate(
        "placementDrive",
        findById("placementDrive", row.driveId)
      );

      out.correctionHistory = rows(
        "studentSelectionCorrectionHistory"
      )
        .filter(record => record.selectionId === row.id)
        .map(record =>
          hydrate("studentSelectionCorrectionHistory", record)
        );
    }

    if (name === "studentSelectionCorrectionHistory") {
      out.performedBy = findById(
        "user",
        row.performedByUserId
      );
    }

    return out;
  }

  function matchesValue(current, condition) {
    if (
      condition === null ||
      typeof condition !== "object" ||
      condition instanceof Date
    ) {
      return current === condition;
    }

    if ("equals" in condition) {
      if (!matchesValue(current, condition.equals)) return false;
    }

    if ("not" in condition) {
      if (matchesValue(current, condition.not)) return false;
    }

    if ("in" in condition) {
      if (!condition.in.includes(current)) return false;
    }

    if ("notIn" in condition) {
      if (condition.notIn.includes(current)) return false;
    }

    if ("contains" in condition) {
      if (typeof current !== "string") return false;

      const expected = String(condition.contains);
      const actual = condition.mode === "insensitive"
        ? current.toLowerCase()
        : current;
      const search = condition.mode === "insensitive"
        ? expected.toLowerCase()
        : expected;

      if (!actual.includes(search)) return false;
    }

    if ("startsWith" in condition) {
      if (
        typeof current !== "string" ||
        !current.startsWith(String(condition.startsWith))
      ) {
        return false;
      }
    }

    if ("endsWith" in condition) {
      if (
        typeof current !== "string" ||
        !current.endsWith(String(condition.endsWith))
      ) {
        return false;
      }
    }

    for (const operator of ["lt", "lte", "gt", "gte"]) {
      if (!(operator in condition)) continue;

      const expected = condition[operator];

      if (operator === "lt" && !(current < expected)) return false;
      if (operator === "lte" && !(current <= expected)) return false;
      if (operator === "gt" && !(current > expected)) return false;
      if (operator === "gte" && !(current >= expected)) return false;
    }

    return true;
  }

  function matches(row, where) {
    if (!where) return true;
    if (!row) return false;

    return Object.entries(where).every(([key, condition]) => {
      if (key === "AND") {
        return Array.isArray(condition)
          ? condition.every(item => matches(row, item))
          : matches(row, condition);
      }

      if (key === "OR") {
        return Array.isArray(condition) &&
          condition.some(item => matches(row, item));
      }

      if (key === "NOT") {
        return Array.isArray(condition)
          ? condition.every(item => !matches(row, item))
          : !matches(row, condition);
      }

      const current = row[key];

      if (
        condition &&
        typeof condition === "object" &&
        !Array.isArray(condition) &&
        !(condition instanceof Date)
      ) {
        // To-one relation filters.
        if ("is" in condition) {
          return condition.is === null
            ? current == null
            : current != null && matches(current, condition.is);
        }

        if ("isNot" in condition) {
          return condition.isNot === null
            ? current != null
            : current == null || !matches(current, condition.isNot);
        }

        // To-many relation filters.
        if ("some" in condition) {
          return (
            Array.isArray(current) &&
            current.some(item => matches(item, condition.some))
          );
        }

        if ("none" in condition) {
          return (
            Array.isArray(current) &&
            !current.some(item => matches(item, condition.none))
          );
        }

        if ("every" in condition) {
          return (
            Array.isArray(current) &&
            current.every(item => matches(item, condition.every))
          );
        }

        // Nested relation conditions, such as:
        // student: { departmentId: 1 }
        // drive: { company: { name: { contains: "Acme" } } }
        const operatorKeys = [
          "equals", "not", "in", "notIn",
          "contains", "startsWith", "endsWith",
          "lt", "lte", "gt", "gte", "mode",
        ];

        const isScalarCondition = Object.keys(condition).some(
          operator => operatorKeys.includes(operator)
        );

        if (isScalarCondition) {
          return matchesValue(current, condition);
        }

        return current != null && matches(current, condition);
      }

      return matchesValue(current, condition);
    });
  }

  function orderPath(orderBy) {
    const path = [];
    let cursor = orderBy;

    while (cursor && typeof cursor === "object") {
      const key = Object.keys(cursor)[0];

      if (!key) break;

      path.push(key);
      cursor = cursor[key];
    }

    return { path, direction: cursor };
  }

  function readPath(object, path) {
    return path.reduce(
      (value, key) => (value == null ? value : value[key]),
      object
    );
  }

  function sortRows(result, orderBy) {
    const orders = orderBy
      ? Array.isArray(orderBy)
        ? orderBy
        : [orderBy]
      : [];

    for (const order of [...orders].reverse()) {
      const { path, direction } = orderPath(order);

      result = [...result].sort((a, b) => {
        const x = readPath(a, path);
        const y = readPath(b, path);

        if (x === y) return 0;
        if (x == null) return direction === "asc" ? -1 : 1;
        if (y == null) return direction === "asc" ? 1 : -1;

        return (x < y ? -1 : 1) *
          (direction === "asc" ? 1 : -1);
      });
    }

    return result;
  }

  function uniqueWhere(where) {
    return where || {};
  }

  function applyData(row, data) {
    for (const [key, value] of Object.entries(data)) {
      if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        !(value instanceof Date) &&
        "increment" in value
      ) {
        row[key] = (row[key] || 0) + value.increment;
      } else if (
        value &&
        typeof value === "object" &&
        !Array.isArray(value) &&
        !(value instanceof Date) &&
        "decrement" in value
      ) {
        row[key] = (row[key] || 0) - value.decrement;
      } else {
        row[key] = value;
      }
    }

    row.updatedAt = new Date();
  }

  function buildModel(name, undoLog) {
    const remember = undo => {
      if (undoLog) undoLog.push(undo);
    };

    return {
      async findUnique({ where }) {
        await tick();

        const row = rows(name).find(rawRow =>
          matches(hydrate(name, clone(rawRow)), uniqueWhere(where))
        );

        return row ? hydrate(name, clone(row)) : null;
      },

      async findFirst({ where, orderBy } = {}) {
        await tick();

        let result = rows(name)
          .map(row => hydrate(name, clone(row)))
          .filter(row => matches(row, where));

        result = sortRows(result, orderBy);

        return result[0] || null;
      },

      async findMany({ where, orderBy, skip = 0, take } = {}) {
        await tick();

        let result = rows(name)
          .map(row => hydrate(name, clone(row)))
          .filter(row => matches(row, where));

        result = sortRows(result, orderBy);

        return result.slice(
          skip,
          take == null ? undefined : skip + take
        );
      },

      async count({ where } = {}) {
        await tick();

        return rows(name)
          .map(row => hydrate(name, clone(row)))
          .filter(row => matches(row, where)).length;
      },

      async create({ data }) {
        await tick();

        if (db.hooks.createError[name]) {
          throw db.hooks.createError[name];
        }

        const row = {
          ...data,
          id: ++db.sequences[name],
          createdAt: new Date(),
          updatedAt: new Date(),
        };

        if (name === "studentSelection") {
          row.selectedAt = row.selectedAt || new Date();
          row.isVoided = row.isVoided ?? false;
          row.version = row.version ?? 1;
        }

        if (
          name === "studentSelection" &&
          (
            !findById("student", row.studentId) ||
            !findById("placementDrive", row.driveId)
          )
        ) {
          throw Object.assign(
            new Error("Foreign key constraint failed"),
            { code: "P2003" }
          );
        }

        if (
          name === "studentSelectionCorrectionHistory" &&
          !findById("studentSelection", row.selectionId)
        ) {
          throw Object.assign(
            new Error("Foreign key constraint failed"),
            { code: "P2003" }
          );
        }

        rows(name).push(row);

        remember(() => {
          const index = rows(name).indexOf(row);

          if (index !== -1) {
            rows(name).splice(index, 1);
          }
        });

        return hydrate(name, clone(row));
      },

      async updateMany({ where, data }) {
        await tick();

        const targets = rows(name).filter(row =>
          matches(hydrate(name, clone(row)), where)
        );

        for (const row of targets) {
          const before = clone(row);

          applyData(row, data);

          remember(() => {
            Object.assign(row, before);
          });
        }

        return { count: targets.length };
      },

      async update({ where, data }) {
        await tick();

        const row = rows(name).find(item =>
          matches(hydrate(name, clone(item)), uniqueWhere(where))
        );

        if (!row) {
          throw Object.assign(
            new Error(`${name} record not found`),
            { code: "P2025" }
          );
        }

        const before = clone(row);

        applyData(row, data);

        remember(() => {
          Object.assign(row, before);
        });

        return hydrate(name, clone(row));
      },

      async deleteMany({ where } = {}) {
        await tick();

        const targets = rows(name).filter(row =>
          matches(hydrate(name, clone(row)), where)
        );

        const removed = [];

        for (const row of targets) {
          const index = rows(name).indexOf(row);

          if (index !== -1) {
            removed.push({ row, index });
            rows(name).splice(index, 1);
          }
        }

        remember(() => {
          for (const item of removed) {
            rows(name).splice(item.index, 0, item.row);
          }
        });

        return { count: targets.length };
      },
    };
  }

  const client = { __db: db };

  for (const name of MODELS) {
    client[name] = buildModel(name, null);
  }

  for (const name of EXCLUDED_MODELS) {
    client[name] = new Proxy(
      {},
      {
        get: (_target, method) => () => {
          throw new Error(
            `V1 must not use ${name}.${String(method)}()`
          );
        },
      }
    );
  }

  client.$transaction = async callback => {
    const undoLog = [];
    const tx = {};

    for (const name of MODELS) {
      tx[name] = buildModel(name, undoLog);
    }

    for (const name of EXCLUDED_MODELS) {
      tx[name] = client[name];
    }

    try {
      return await callback(tx);
    } catch (error) {
      for (const undo of undoLog.reverse()) {
        undo();
      }

      throw error;
    }
  };

  return client;
}

module.exports = { createInMemoryPrisma };
