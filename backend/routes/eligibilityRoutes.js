const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const validate = require("../middleware/validateMiddleware");
const { jobIdParamSchema } = require("../validators/schemas");
const { checkEligibility } = require("../controllers/eligibilityController");

router.get(
    "/:jobId",
    protect,
    authorize("student"),
    validate({ params: jobIdParamSchema }),
    checkEligibility
);

module.exports = router;
