const jwt = require("jsonwebtoken");
const { getEnv } = require("../config/env");
const AppError = require("../utils/AppError");

const protect = (req, _res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return next(new AppError(401, "Not authorized, token missing"));
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
        return next(new AppError(401, "Not authorized, token missing"));
    }

    try {
        const env = getEnv();
        const decoded = jwt.verify(token, env.JWT_SECRET);
        req.user = { id: decoded.id, role: decoded.role };
        next();
    } catch (err) {
        next(err);
    }
};

module.exports = protect;
