const express = require("express")
const router = express.Router()

const authMiddleware = require("../middleware/auth.middleware")
const roleMiddleware = require("../middleware/role.middleware")

const {createCampaign, getAllCampaigns, getCampaignById, updateCampaign, cancelCampaign} = require("../controllers/emailCampaign.controller")
const workflow = require("../controllers/emailCampaignWorkflow.controller")
const requireTpo = [authMiddleware, roleMiddleware("TPO")]

router.post("/", authMiddleware, roleMiddleware("TPO"), createCampaign)
router.get("/", authMiddleware, roleMiddleware("TPO"), getAllCampaigns)
router.get("/:campaignId", authMiddleware, roleMiddleware("TPO"), getCampaignById)
router.patch("/:campaignId", authMiddleware, roleMiddleware("TPO"), updateCampaign)
router.post("/:campaignId/cancel", authMiddleware, roleMiddleware("TPO"), cancelCampaign)
router.get("/:campaignId/preview", requireTpo, workflow.preview)
router.post("/:campaignId/revalidate", requireTpo, workflow.revalidate)
router.post("/:campaignId/confirm", requireTpo, workflow.confirm)
router.post("/:campaignId/send", requireTpo, workflow.send)
router.get("/:campaignId/recipients", requireTpo, workflow.listRecipients)

module.exports = router
