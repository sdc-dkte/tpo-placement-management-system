
const express = require("express");

const router = express.Router();

// Route imports
const healthRoutes = require("./health.routes");
const authRoutes = require("./auth.routes");
const importRoutes = require("./import.routes");

const studentRoutes = require("./student.routes");
const companyRoutes = require("./company.routes");
const jobRoleRoutes = require("./jobRole.routes");

const driveRoutes = require("./drive.routes");
const eligibilityRoutes = require("./eligibility.routes");
const selectionRoutes = require("./selection.routes");

const dashboardRoutes = require("./dashboard.routes");
const reportRoutes = require("./report.routes");
const documentRoutes = require("./document.routes");
const emailCampaignRoutes = require("./emailCampaign.routes");
const departmentRoutes = require("./department.routes");
const analyticsRoutes = require("./analytics.routes");
const auditLogRoutes = require("./auditLog.routes");

// API route registration
router.use("/health", healthRoutes);
router.use("/auth", authRoutes);
router.use("/import", importRoutes);

router.use("/students", studentRoutes);
router.use("/companies", companyRoutes);
router.use("/", jobRoleRoutes);

router.use("/drives", driveRoutes);
router.use("/eligibility", eligibilityRoutes);
router.use("/selections", selectionRoutes);

router.use("/dashboard", dashboardRoutes);
router.use("/reports", reportRoutes);
router.use("/documents", documentRoutes);
router.use("/email-campaigns", emailCampaignRoutes);
router.use("/departments", departmentRoutes);
router.use("/analytics", analyticsRoutes);
router.use("/audit-logs", auditLogRoutes);

module.exports = router;
