const workflow = require("../services/emailCampaignWorkflow.service");

function handle(operation) {
    return async (req, res, next) => {
        const id = Number(req.params.campaignId);
        if (!Number.isInteger(id) || id < 1 || id > 2_147_483_647) {
            return res.status(400).json({ success: false, message: "Invalid campaign ID." });
        }
        try {
            const data = await operation(id, req.query);
            return res.json({ success: true, data });
        } catch (error) {
            if (error.code === "P2034") {
                return res.status(409).json({ success: false, message: "The campaign changed during the operation." });
            }
            return next(error);
        }
    };
}

const listRecipients = handle((id, query) => {
    const page = Number(query.page ?? 1);
    const limit = Number(query.limit ?? 20);
    const { status } = query;
    if (!Number.isSafeInteger(page) || page < 1 ||
        !Number.isInteger(limit) || limit < 1 || limit > 100 ||
        (page - 1) * limit > 2_147_483_647 ||
        (status !== undefined && !["PENDING", "SENT", "FAILED"].includes(status))) {
        throw Object.assign(new Error("Invalid pagination or recipient status."), { statusCode: 400 });
    }
    return workflow.listRecipients(id, { page, limit, status });
});

module.exports = {
    preview: handle(workflow.preview),
    revalidate: handle(workflow.revalidate),
    confirm: handle(workflow.confirm),
    send: handle(workflow.send),
    listRecipients,
};
