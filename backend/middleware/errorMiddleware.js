const AppError = require("../utils/AppError");

const notFoundHandler = (req, res, next) => {
    next(new AppError(404, `Route not found: ${req.method} ${req.originalUrl}`));
};

const errorHandler = (err, req, res, _next) => {
    let statusCode = err.statusCode || 500;
    let message = err.isOperational ? err.message : "Internal server error";
    let details = err.isOperational ? err.details : undefined;

    // Mongoose invalid ObjectId
    if (err.name === "CastError") {
        statusCode = 400;
        message = `Invalid ${err.path || "identifier"} format`;
    }

    // Mongoose duplicate key error (e.g. unique email or studentId+jobId)
    if (err.code === 11000) {
        statusCode = 409;
        const fields = Object.keys(err.keyPattern || err.keyValue || {});
        if (fields.includes("studentId") && fields.includes("jobId")) {
            message = "You have already applied for this placement drive";
        } else if (fields.includes("email")) {
            message = "An account with this email already exists";
        } else {
            message = "A record with the provided unique value already exists";
        }
    }

    // Mongoose schema validation error
    if (err.name === "ValidationError") {
        statusCode = 400;
        message = "Validation failed";
        details = Object.values(err.errors || {}).map((e) => ({
            field: e.path,
            message: e.message,
        }));
    }

    // JWT errors
    if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
        statusCode = 401;
        message =
            err.name === "TokenExpiredError"
                ? "Session expired, please sign in again"
                : "Not authorized, invalid token";
    }

    // Multer upload errors
    if (err.name === "MulterError") {
        statusCode = 400;
        if (err.code === "LIMIT_FILE_SIZE") {
            message = "File is too large. Maximum allowed size is exceeded.";
        } else {
            message = "File upload failed. Please upload a single valid PDF file.";
        }
    }

    // Body parser malformed JSON
    if (err.type === "entity.parse.failed") {
        statusCode = 400;
        message = "Malformed JSON payload";
    }

    // CORS error
    if (err.message === "Not allowed by CORS") {
        statusCode = 403;
        message = "Origin is not allowed by CORS policy";
    }

    if (process.env.NODE_ENV !== "test" && statusCode >= 500) {
        console.error("[ERROR]", err);
    }

    const responseBody = {
        message,
    };

    if (details) {
        responseBody.errors = details;
    }

    res.status(statusCode).json(responseBody);
};

module.exports = {
    notFoundHandler,
    errorHandler,
};
