const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const validate = require("../middleware/validateMiddleware");
const {
    createJobSchema,
    updateJobSchema,
    updateJobStatusSchema,
    idParamSchema,
    paginationQuerySchema,
} = require("../validators/schemas");
const {
    createJob,
    getJobs,
    getJobById,
    updateJob,
    updateJobStatus,
    deleteJob,
    getAnalyticsSummary,
} = require("../controllers/jobController");

router.get("/analytics/summary", protect, authorize("admin"), getAnalyticsSummary);

router.post(
    "/",
    protect,
    authorize("admin"),
    validate({ body: createJobSchema }),
    createJob
);

router.get("/", protect, validate({ query: paginationQuerySchema }), getJobs);

router.get("/:id", protect, validate({ params: idParamSchema }), getJobById);

router.put(
    "/:id",
    protect,
    authorize("admin"),
    validate({ params: idParamSchema, body: updateJobSchema }),
    updateJob
);

router.patch(
    "/:id/status",
    protect,
    authorize("admin"),
    validate({ params: idParamSchema, body: updateJobStatusSchema }),
    updateJobStatus
);

router.delete(
    "/:id",
    protect,
    authorize("admin"),
    validate({ params: idParamSchema }),
    deleteJob
);

module.exports = router;
