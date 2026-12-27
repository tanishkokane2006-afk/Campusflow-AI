const { rateLimit } = require("express-rate-limit");

const createRateLimiter = ({ windowMs, max, message, skipInTest = true }) => {
    return rateLimit({
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        skip: () => skipInTest && process.env.NODE_ENV === "test",
        message: { message },
    });
};

const authLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 15,
    message: "Too many authentication attempts. Please try again after 15 minutes.",
});

const aiLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 10,
    message: "AI request limit reached. Please wait a few minutes before generating more questions.",
});

const apiLimiter = createRateLimiter({
    windowMs: 15 * 60 * 1000,
    max: 300,
    message: "Too many requests from this IP. Please slow down and try again.",
});

module.exports = {
    createRateLimiter,
    authLimiter,
    aiLimiter,
    apiLimiter,
};
