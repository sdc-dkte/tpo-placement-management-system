
const prisma = require("../prismaClient");

const VALID_ACTIONS = [
    "CREATE",
    "UPDATE",
    "DELETE",
    "IMPORT",
    "APPROVE",
    "REVOKE",
    "SEND",
    "LOGIN",
];

async function createAuditLog(
    {
        userId,
        action,
        entity,
        entityId,
        description,
        oldData,
        newData,
        ipAddress,
    },
    tx = prisma
) {
    if (!Number.isInteger(userId) || userId <= 0) {
        throw new Error("INVALID_AUDIT_USER_ID");
    }

    if (!VALID_ACTIONS.includes(action)) {
        throw new Error("INVALID_AUDIT_ACTION");
    }

    if (!entity || typeof entity !== "string") {
        throw new Error("INVALID_AUDIT_ENTITY");
    }

    if (entityId === undefined || entityId === null) {
        throw new Error("INVALID_AUDIT_ENTITY_ID");
    }

    if (description !== undefined && typeof description !== "string") {
        throw new Error("INVALID_AUDIT_DESCRIPTION");
    }

    if (ipAddress !== undefined && typeof ipAddress !== "string") {
        throw new Error("INVALID_AUDIT_IP_ADDRESS");
    }

    if (!tx || typeof tx.auditLog?.create !== "function") {
        throw new Error("INVALID_AUDIT_CLIENT");
    }

    return tx.auditLog.create({
        data: {
            userId,
            action,
            entity,
            entityId: String(entityId),
            description,
            oldData,
            newData,
            ipAddress,
        },
    });
}

module.exports = {
    createAuditLog,
};
