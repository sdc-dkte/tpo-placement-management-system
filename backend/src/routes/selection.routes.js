
const express = require("express");
const router = express.Router();

const auth = require("../middleware/auth.middleware");
const allowRoles = require("../middleware/role.middleware");
const c = require("../controllers/selection.controller");

// Bulk selection — TPO only
router.post("/bulk", auth, allowRoles("TPO"), c.bulkCreateSelections);

// Selection preview — TPO only (no database writes)
router.post("/preview", auth, allowRoles("TPO"), c.previewSelections);

// Existing routes
router.post("/", auth, allowRoles("TPO"), c.createSelection);
router.get("/", auth, allowRoles("TPO"), c.listSelections);

// Selection corrections — TPO only
router.post(
    "/:selectionId/corrections",
    auth,
    allowRoles("TPO"),
    c.correctSelection
);

// Selection details and status
router.get("/:selectionId", auth, allowRoles("TPO"), c.getSelection);
router.patch("/:selectionId/status", auth, allowRoles("TPO"), c.updateSelectionStatus);

module.exports = router;
