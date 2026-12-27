const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const validate = require("../middleware/validateMiddleware");
const {
    applyJobSchema,
    updateApplicationStatusSchema,
    idParamSchema,
    jobIdParamSchema,
    paginationQuerySchema,
} = require("../validators/schemas");
const {
    applyForJob,
    getMyApplications,
    getJobApplications,
    updateApplicationStatus,
} = require("../controllers/applicationController");

// Student applies for a job
router.post(
    "/",
    protect,
    authorize("student"),
    validate({ body: applyJobSchema }),
    applyForJob
);

// Student views their applications
router.get(
    "/my",
    protect,
    authorize("student"),
    validate({ query: paginationQuerySchema }),
    getMyApplications
);

// Admin views applicants for a particular job
router.get(
    "/job/:jobId",
    protect,
    authorize("admin"),
    validate({ params: jobIdParamSchema, query: paginationQuerySchema }),
    getJobApplications
);

// Admin updates application status
router.put(
    "/:id/status",
    protect,
    authorize("admin"),
    validate({ params: idParamSchema, body: updateApplicationStatusSchema }),
    updateApplicationStatus
);

module.exports = router;
