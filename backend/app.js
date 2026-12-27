const express = require("express");
const helmet = require("helmet");
const cors = require("cors");
const { getEnv } = require("./config/env");
const { getDBStatus } = require("./config/db");
const { apiLimiter } = require("./middleware/rateLimitMiddleware");
const { notFoundHandler, errorHandler } = require("./middleware/errorMiddleware");

const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const companyRoutes = require("./routes/companyRoutes");
const jobRoutes = require("./routes/jobRoutes");
const eligibilityRoutes = require("./routes/eligibilityRoutes");
const applicationRoutes = require("./routes/applicationRoutes");
const aiRoutes = require("./routes/aiRoutes");

const createApp = () => {
    const env = getEnv();
    const app = express();

    // Respect reverse proxy headers (Render / Vercel / Nginx)
    app.set("trust proxy", 1);

    // Security headers
    app.use(
        helmet({
            crossOriginResourcePolicy: { policy: "cross-origin" },
        })
    );

    // Strict CORS allowlist
    app.use(
        cors({
            origin: (origin, callback) => {
                // Allow non-browser clients (curl, server-to-server, tests)
                if (!origin) return callback(null, true);
                if (env.corsOrigins.includes(origin)) {
                    return callback(null, true);
                }
                return callback(new Error("Not allowed by CORS"));
            },
            credentials: true,
            methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
            allowedHeaders: ["Content-Type", "Authorization"],
        })
    );

    app.use(express.json({ limit: "1mb" }));
    app.use(express.urlencoded({ extended: false, limit: "1mb" }));

    // Global baseline rate limit for API routes
    app.use("/api", apiLimiter);

    // Health check endpoint (used by Render/uptime monitors)
    app.get("/health", (_req, res) => {
        const dbStatus = getDBStatus();
        const isHealthy = dbStatus === "connected";
        res.status(isHealthy ? 200 : 503).json({
            status: isHealthy ? "ok" : "degraded",
            database: dbStatus,
            uptimeSeconds: Math.floor(process.uptime()),
            timestamp: new Date().toISOString(),
        });
    });

    app.get("/", (_req, res) => {
        res.json({
            name: "CampusFlow AI API",
            status: "running",
            health: "/health",
        });
    });

    app.use("/api/auth", authRoutes);
    app.use("/api/users", userRoutes);
    app.use("/api/companies", companyRoutes);
    app.use("/api/jobs", jobRoutes);
    app.use("/api/eligibility", eligibilityRoutes);
    app.use("/api/applications", applicationRoutes);
    app.use("/api/ai", aiRoutes);

    app.use(notFoundHandler);
    app.use(errorHandler);

    return app;
};

module.exports = createApp;
