const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const validate = require("../middleware/validateMiddleware");
const { aiLimiter } = require("../middleware/rateLimitMiddleware");
const { generateInterviewQuestionsSchema } = require("../validators/schemas");
const { createInterviewQuestions } = require("../controllers/aiController");

router.post(
    "/interview-questions",
    protect,
    authorize("student"),
    aiLimiter,
    validate({ body: generateInterviewQuestionsSchema }),
    createInterviewQuestions
);

module.exports = router;
