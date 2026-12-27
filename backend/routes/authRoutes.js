const express = require("express");
const router = express.Router();
const validate = require("../middleware/validateMiddleware");
const { authLimiter } = require("../middleware/rateLimitMiddleware");
const { registerSchema, loginSchema } = require("../validators/schemas");
const { registerUser, loginUser } = require("../controllers/authController");

router.post("/register", authLimiter, validate({ body: registerSchema }), registerUser);
router.post("/login", authLimiter, validate({ body: loginSchema }), loginUser);

module.exports = router;
