const AppError = require("../utils/AppError");

const formatZodIssues = (error) => {
    return error.issues.map((issue) => ({
        field: issue.path.join(".") || "body",
        message: issue.message,
    }));
};

const validate = (schemas = {}) => {
    return (req, res, next) => {
        if (schemas.params) {
            const parsed = schemas.params.safeParse(req.params);
            if (!parsed.success) {
                return next(new AppError(400, "Invalid route parameters", formatZodIssues(parsed.error)));
            }
            req.validatedParams = parsed.data;
        }

        if (schemas.query) {
            const parsed = schemas.query.safeParse(req.query);
            if (!parsed.success) {
                return next(new AppError(400, "Invalid query parameters", formatZodIssues(parsed.error)));
            }
            req.validatedQuery = parsed.data;
        }

        if (schemas.body) {
            const parsed = schemas.body.safeParse(req.body);
            if (!parsed.success) {
                return next(new AppError(400, "Validation failed", formatZodIssues(parsed.error)));
            }
            req.body = parsed.data;
        }

        next();
    };
};

module.exports = validate;
