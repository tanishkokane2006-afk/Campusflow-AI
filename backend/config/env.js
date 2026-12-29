const { z } = require("zod");

const envSchema = z.object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().max(65535).default(5000),
    MONGO_URI: z.string().min(1, "MONGO_URI is required"),
    JWT_SECRET: z.string().min(16, "JWT_SECRET must be at least 16 characters"),
    JWT_EXPIRES_IN: z.string().default("1d"),
    CORS_ORIGINS: z.string().default("http://localhost:5173,http://127.0.0.1:5173"),
    MAX_UPLOAD_MB: z.coerce.number().positive().max(20).default(5),

    // AI provider configuration (at least one key needed for /api/ai endpoints)
    AI_PROVIDER: z.enum(["auto", "gemini", "openai"]).default("auto"),
    GEMINI_API_KEY: z.string().optional(),
    GEMINI_MODEL: z.string().default("gemini-2.0-flash"),
    OPENAI_API_KEY: z.string().optional(),
    OPENAI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
    OPENAI_MODEL: z.string().default("gpt-4o-mini"),

    // HTTPS Email API (Resend) — works on Render/serverless where SMTP ports are blocked
    RESEND_API_KEY: z.string().optional(),
    RESEND_API_URL: z.string().url().default("https://api.resend.com/emails"),
    EMAIL_FROM: z.string().default("CampusFlow AI <onboarding@resend.dev>"),

    // Seed script configuration (never hardcoded admin passwords)
    SEED_ADMIN_EMAIL: z.string().email().optional().or(z.literal("")),
    SEED_ADMIN_PASSWORD: z.string().optional(),
    SEED_DEMO_STUDENTS: z
        .enum(["true", "false"])
        .optional()
        .transform((val) => val === "true"),
    DEMO_STUDENT_PASSWORD: z.string().optional(),
});

let cachedEnv = null;

const getEnv = (options = {}) => {
    if (cachedEnv && !options.reload) {
        return cachedEnv;
    }

    const parsed = envSchema.safeParse(process.env);
    if (!parsed.success) {
        const issues = parsed.error.issues
            .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
            .join("\n");
        const error = new Error(`Invalid environment configuration:\n${issues}`);
        error.isEnvError = true;
        throw error;
    }

    const data = parsed.data;
    const corsOrigins = data.CORS_ORIGINS.split(",")
        .map((origin) => origin.trim().replace(/\/+$/, ""))
        .filter(Boolean);

    cachedEnv = {
        ...data,
        corsOrigins,
    };

    return cachedEnv;
};

const resetEnvCache = () => {
    cachedEnv = null;
};

module.exports = {
    getEnv,
    resetEnvCache,
};
