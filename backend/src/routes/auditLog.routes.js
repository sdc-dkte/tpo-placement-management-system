
const express = require("express");
const router = express.Router();

const authenticateToken = require("../middleware/auth.middleware");
const allowRoles = require("../middleware/role.middleware");

const {
    getAuditLogs,
} = require("../controllers/auditLog.controller");

router.use(authenticateToken);
router.use(allowRoles("TPO"));

router.get("/", getAuditLogs);

module.exports = router;
