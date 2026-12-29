
const prisma = require("../prismaClient");

const getAuditLogs = async (req, res) => {
    try {
        const page = Number.parseInt(req.query.page, 10) || 1;
        const limit = Number.parseInt(req.query.limit, 10) || 20;

        if (
            !Number.isInteger(page) ||
            !Number.isInteger(limit) ||
            page < 1 ||
            limit < 1 ||
            limit > 100
        ) {
            return res.status(400).json({
                success: false,
                message: "Page must be positive and limit must be between 1 and 100.",
            });
        }

        const { action, entity } = req.query;

        const allowedActions = [
            "CREATE", "UPDATE", "DELETE", "IMPORT",
            "APPROVE", "REVOKE", "SEND", "LOGIN",
        ];

        if (action && !allowedActions.includes(action)) {
            return res.status(400).json({
                success: false,
                message: "Invalid audit action.",
            });
        }

        if (entity && (typeof entity !== "string" || entity.length > 100)) {
            return res.status(400).json({
                success: false,
                message: "Invalid entity filter.",
            });
        }

        const where = {
            ...(action && { action }),
            ...(entity && { entity }),
        };

        const [logs, total] = await prisma.$transaction([
            prisma.auditLog.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: (page - 1) * limit,
                take: limit,
                select: {
                    id: true,
                    userId: true,
                    action: true,
                    entity: true,
                    entityId: true,
                    description: true,
                    oldData: true,
                    newData: true,
                    ipAddress: true,
                    createdAt: true,
                },
            }),
            prisma.auditLog.count({ where }),
        ]);

        return res.status(200).json({
            success: true,
            data: logs,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    } catch (error) {
        console.error("Error fetching audit logs:", error);

        return res.status(500).json({
            success: false,
            message: "Failed to fetch audit logs.",
        });
    }
};

module.exports = { getAuditLogs };

