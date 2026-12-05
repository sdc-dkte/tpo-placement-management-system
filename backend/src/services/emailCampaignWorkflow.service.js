const prisma = require("../prismaClient");
const { evaluateStudentEligibility } = require("./eligibility.service");
const { createTransporter } = require("./email.service");

function workflowError(statusCode, message) {
    return Object.assign(new Error(message), { statusCode });
}

async function getCampaign(id) {
    const campaign = await prisma.emailCampaign.findUnique({ where: { id } });
    if (!campaign) {
        throw workflowError(404, "Email campaign not found.");
    }
    return campaign;
}

async function getEligibleRecipients(db, driveId, studentIds) {
    const drive = await db.placementDrive.findUnique({
        where: { id: driveId },
        include: { eligibilityCriteria: true, eligibleBranches: true, eligibleYears: true },
    });
    if (!drive || ["COMPLETED", "CANCELLED"].includes(drive.status)) {
        throw workflowError(409, "The drive must be upcoming or ongoing.");
    }

    const departmentIds = drive.eligibleBranches.map(({ departmentId }) => departmentId);
    const years = drive.eligibleYears.map(({ graduationYear }) => graduationYear);
    const students = await db.student.findMany({
        where: {
            user: { isActive: true },
            ...(studentIds && { id: { in: studentIds } }),
            ...(departmentIds.length && { departmentId: { in: departmentIds } }),
            ...(years.length && { graduationYear: { in: years } }),
        },
        include: {
            user: { select: { email: true } },
            selection: { select: { id: true } },
        },
        orderBy: { id: "asc" },
    });

    return students
        .filter((student) => evaluateStudentEligibility(
            student, drive.eligibilityCriteria, departmentIds, years
        ).isEligible)
        .map(({ id, user }) => ({ studentId: id, emailAddress: user.email }));
}

async function preview(id) {
    const campaign = await getCampaign(id);
    const recipients = await getEligibleRecipients(prisma, campaign.driveId);
    return { recipientCount: recipients.length, recipients };
}

async function revalidate(id) {
    const campaign = await getCampaign(id);
    if (campaign.status === "DRAFT") {
        return preview(id);
    }
    if (campaign.status !== "QUEUED") {
        throw workflowError(409, "Only draft or queued campaigns can be revalidated.");
    }

    const confirmed = await prisma.emailRecipient.findMany({
        where: { campaignId: id },
        select: { studentId: true, emailAddress: true },
        orderBy: { studentId: "asc" },
    });
    const current = await getEligibleRecipients(
        prisma, campaign.driveId, confirmed.map(({ studentId }) => studentId)
    );
    const currentAddresses = new Map(current.map(({ studentId, emailAddress }) => [studentId, emailAddress]));
    const recipients = confirmed.filter(({ studentId, emailAddress }) =>
        currentAddresses.get(studentId) === emailAddress
    );
    return {
        recipientCount: recipients.length,
        recipients,
        excludedStudentIds: confirmed
            .filter(({ studentId, emailAddress }) => currentAddresses.get(studentId) !== emailAddress)
            .map(({ studentId }) => studentId),
    };
}

async function confirm(id) {
    const campaign = await getCampaign(id);
    if (campaign.status !== "DRAFT") {
        throw workflowError(409, "Only draft campaigns can be confirmed.");
    }

    return prisma.$transaction(async (tx) => {
        const confirmedAt = new Date();
        const claimed = await tx.emailCampaign.updateMany({
            where: { id, status: "DRAFT", subject: campaign.subject, body: campaign.body },
            data: { status: "QUEUED", confirmedAt },
        });
        if (!claimed.count) {
            throw workflowError(409, "The campaign changed before confirmation.");
        }
        const recipients = await getEligibleRecipients(tx, campaign.driveId);
        if (!recipients.length) {
            throw workflowError(409, "No eligible recipients were found.");
        }
        await tx.emailRecipient.createMany({
            data: recipients.map((recipient) => ({ ...recipient, campaignId: id })),
        });
        return { id, status: "QUEUED", confirmedAt, recipientCount: recipients.length };
    }, { isolationLevel: "RepeatableRead" });
}

async function send(id) {
    const campaign = await getCampaign(id);
    if (campaign.status !== "QUEUED") {
        throw workflowError(409, "Only queued campaigns can be sent.");
    }

    const { recipients } = await revalidate(id);
    const eligibleIds = new Set(recipients.map(({ studentId }) => studentId));
    const transport = eligibleIds.size ? createTransporter() : null;
    const pending = await prisma.emailRecipient.findMany({
        where: { campaignId: id, status: "PENDING" },
        orderBy: { id: "asc" },
    });
    const claimed = await prisma.emailCampaign.updateMany({
        where: { id, status: "QUEUED" },
        data: { status: "SENDING", startedAt: new Date() },
    });
    if (!claimed.count) {
        throw workflowError(409, "The campaign changed before sending.");
    }

    let sentCount = 0;
    for (const recipient of pending) {
        let sentAt = null;
        if (eligibleIds.has(recipient.studentId)) {
            try {
                const result = await transport.sendMail({
                    from: process.env.SMTP_FROM || process.env.SMTP_USER,
                    to: { address: recipient.emailAddress, name: "" },
                    subject: campaign.subject,
                    text: campaign.body,
                });
                if (result.accepted?.includes(recipient.emailAddress)) {
                    sentAt = new Date();
                }
            } catch {
                // Record this attempt and continue with the rest of the recipients.
            }
        }
        await prisma.emailRecipient.update({
            where: { id: recipient.id },
            data: { status: sentAt ? "SENT" : "FAILED", sentAt },
        });
        if (sentAt) sentCount++;
    }

    const failedCount = pending.length - sentCount;
    let status = "FAILED";
    if (sentCount) {
        status = failedCount ? "COMPLETED_WITH_FAILURES" : "COMPLETED";
    }
    const completedAt = new Date();
    await prisma.emailCampaign.update({
        where: { id },
        data: { status, completedAt },
    });
    return { id, status, completedAt, sentCount, failedCount };
}

async function listRecipients(id, { page, limit, status }) {
    await getCampaign(id);
    const where = { campaignId: id, ...(status && { status }) };
    const [recipients, total] = await prisma.$transaction([
        prisma.emailRecipient.findMany({
            where,
            skip: (page - 1) * limit,
            take: limit,
            orderBy: { id: "asc" },
        }),
        prisma.emailRecipient.count({ where }),
    ]);
    return { recipients, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
}

module.exports = { preview, revalidate, confirm, send, listRecipients };
