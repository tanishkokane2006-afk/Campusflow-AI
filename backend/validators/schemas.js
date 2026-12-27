const { z } = require("zod");
const { APPLICATION_STATUSES } = require("../utils/constants");

const objectIdSchema = z
    .string()
    .regex(/^[0-9a-fA-F]{24}$/, "Invalid ID format");

const skillsArraySchema = z
    .union([
        z.array(z.string().trim().min(1).max(60)),
        z.string().transform((val) =>
            val
                .split(",")
                .map((s) => s.trim())
                .filter(Boolean)
        ),
    ])
    .transform((arr) => {
        const seen = new Set();
        return arr.filter((skill) => {
            const key = skill.toLowerCase();
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    });

const optionalUrlSchema = z
    .string()
    .trim()
    .max(300)
    .refine(
        (val) => {
            if (!val) return true;
            try {
                const url = new URL(val.startsWith("http") ? val : `https://${val}`);
                return url.protocol === "http:" || url.protocol === "https:";
            } catch {
                return false;
            }
        },
        { message: "Website must be a valid HTTP/HTTPS URL" }
    )
    .optional();

// Auth schemas
const registerSchema = z.object({
    name: z.string().trim().min(2, "Name must be at least 2 characters").max(120),
    email: z.string().trim().email("Valid email is required").toLowerCase(),
    password: z
        .string()
        .min(6, "Password must be at least 6 characters")
        .max(128),
    branch: z.string().trim().min(2, "Branch is required").max(30).transform((v) => v.toUpperCase()),
    cgpa: z.coerce
        .number()
        .finite()
        .min(0, "CGPA must be between 0 and 10")
        .max(10, "CGPA must be between 0 and 10"),
    graduationYear: z.coerce.number().int().min(2000).max(2100),
    skills: skillsArraySchema.optional().default([]),
    education: z.string().trim().max(200).optional(),
    phone: z.string().trim().max(30).optional(),
});

const loginSchema = z.object({
    email: z.string().trim().email("Valid email is required").toLowerCase(),
    password: z.string().min(1, "Password is required"),
});

// User schemas
const updateProfileSchema = z
    .object({
        name: z.string().trim().min(2).max(120).optional(),
        phone: z.string().trim().max(30).optional(),
        education: z.string().trim().max(200).optional(),
        branch: z.string().trim().min(2).max(30).transform((v) => v.toUpperCase()).optional(),
        cgpa: z.coerce
            .number()
            .finite()
            .min(0, "CGPA must be between 0 and 10")
            .max(10, "CGPA must be between 0 and 10")
            .optional(),
        graduationYear: z.coerce.number().int().min(2000).max(2100).optional(),
        skills: skillsArraySchema.optional(),
    })
    .refine((obj) => Object.keys(obj).length > 0, {
        message: "At least one profile field must be provided",
    });

const verifyCgpaSchema = z.object({
    verified: z.boolean(),
    cgpa: z.coerce
        .number()
        .finite()
        .min(0, "CGPA must be between 0 and 10")
        .max(10, "CGPA must be between 0 and 10")
        .optional(),
});

// Company schemas
const createCompanySchema = z.object({
    name: z.string().trim().min(2, "Company name is required").max(120),
    industry: z.string().trim().max(120).optional(),
    website: optionalUrlSchema,
    description: z.string().trim().max(2000).optional(),
});

const updateCompanySchema = createCompanySchema
    .partial()
    .refine((obj) => Object.keys(obj).length > 0, {
        message: "At least one company field must be provided",
    });

// Job schemas
const branchListSchema = z
    .array(z.string().trim().min(2).max(30).transform((v) => v.toUpperCase()))
    .min(1, "At least one eligible branch is required");

const createJobSchema = z.object({
    companyId: objectIdSchema,
    title: z.string().trim().min(2, "Job title is required").max(160),
    description: z
        .string()
        .trim()
        .min(10, "Description must be at least 10 characters")
        .max(5000),
    skills: skillsArraySchema.optional().default([]),
    location: z.string().trim().min(2, "Location is required").max(160),
    salary: z.string().trim().max(100).optional(),
    minimumCGPA: z.coerce
        .number()
        .finite()
        .min(0, "Minimum CGPA must be between 0 and 10")
        .max(10, "Minimum CGPA must be between 0 and 10"),
    eligibleBranches: branchListSchema,
    deadline: z.coerce
        .date()
        .refine((date) => !Number.isNaN(date.getTime()), "Valid deadline date is required"),
    status: z.enum(["open", "closed"]).optional().default("open"),
    allowPlacedStudents: z.boolean().optional().default(false),
    requireVerifiedCGPA: z.boolean().optional().default(false),
});

const updateJobSchema = createJobSchema
    .partial()
    .refine((obj) => Object.keys(obj).length > 0, {
        message: "At least one job field must be provided",
    });

const updateJobStatusSchema = z.object({
    status: z.enum(["open", "closed"]),
});

// Application schemas
const applyJobSchema = z.object({
    jobId: objectIdSchema,
});

const updateApplicationStatusSchema = z.object({
    status: z.enum(APPLICATION_STATUSES),
});

// AI schemas
const generateInterviewQuestionsSchema = z
    .object({
        jobId: objectIdSchema.optional(),
        role: z.string().trim().min(2).max(160).optional(),
        company: z.string().trim().min(1).max(120).optional(),
        jobDescription: z.string().trim().min(10).max(4000).optional(),
        requiredSkills: skillsArraySchema.optional(),
    })
    .refine((data) => Boolean(data.jobId || (data.role && data.jobDescription)), {
        message: "Provide either a jobId or both role and jobDescription",
    });

// Common param & query schemas
const idParamSchema = z.object({
    id: objectIdSchema,
});

const jobIdParamSchema = z.object({
    jobId: objectIdSchema,
});

const paginationQuerySchema = z.object({
    page: z.coerce.number().int().positive().optional(),
    limit: z.coerce.number().int().positive().max(100).optional(),
    search: z.string().trim().max(120).optional(),
    branch: z.string().trim().max(30).optional(),
    status: z.string().trim().max(30).optional(),
    verified: z.enum(["true", "false"]).optional(),
    eligibleOnly: z.enum(["true", "false"]).optional(),
});

module.exports = {
    objectIdSchema,
    registerSchema,
    loginSchema,
    updateProfileSchema,
    verifyCgpaSchema,
    createCompanySchema,
    updateCompanySchema,
    createJobSchema,
    updateJobSchema,
    updateJobStatusSchema,
    applyJobSchema,
    updateApplicationStatusSchema,
    generateInterviewQuestionsSchema,
    idParamSchema,
    jobIdParamSchema,
    paginationQuerySchema,
};
