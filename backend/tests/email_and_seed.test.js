const bcrypt = require("bcrypt");
const User = require("../models/User");
const Company = require("../models/Company");
const Job = require("../models/Job");
const { getEnv, resetEnvCache } = require("../config/env");
const { sendApplicationStatusEmail, setEmailSender } = require("../services/emailService");
const { runSeed } = require("../seed");
const { connectTestDB, clearTestDB, closeTestDB } = require("./setup");

const originalFetch = global.fetch;

beforeAll(async () => {
    await connectTestDB();
});

afterEach(async () => {
    global.fetch = originalFetch;
    setEmailSender(null);
    delete process.env.RESEND_API_KEY;
    delete process.env.RESEND_API_URL;
    delete process.env.EMAIL_FROM;
    delete process.env.SEED_ADMIN_EMAIL;
    delete process.env.SEED_ADMIN_PASSWORD;
    delete process.env.SEED_DEMO_STUDENTS;
    delete process.env.DEMO_STUDENT_PASSWORD;
    process.env.NODE_ENV = "test";
    resetEnvCache();
    await clearTestDB();
});

afterAll(async () => {
    await closeTestDB();
});

describe("HTTPS Email API (Resend)", () => {
    test("Skips gracefully when RESEND_API_KEY is not configured", async () => {
        const result = await sendApplicationStatusEmail({
            to: "student@example.com",
            studentName: "Amit",
            jobTitle: "SWE",
            companyName: "TCS Digital",
            status: "Shortlisted",
        });

        expect(result.sent).toBe(false);
        expect(result.reason).toContain("RESEND_API_KEY");
    });

    test("Sends HTTPS POST with Bearer key and escaped HTML body", async () => {
        process.env.RESEND_API_KEY = "re_test_key_123";
        process.env.EMAIL_FROM = "CampusFlow <noreply@campusflow.test>";
        resetEnvCache();

        global.fetch = jest.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ id: "email_abc" }),
        });

        const result = await sendApplicationStatusEmail({
            to: "student@example.com",
            studentName: "<script>alert(1)</script>",
            jobTitle: "Software Engineer",
            companyName: "FinCore & Co",
            status: "Interview",
        });

        expect(result).toEqual({ sent: true, id: "email_abc" });
        expect(global.fetch).toHaveBeenCalledTimes(1);

        const [url, options] = global.fetch.mock.calls[0];
        expect(url).toBe("https://api.resend.com/emails");
        expect(options.method).toBe("POST");
        expect(options.headers.Authorization).toBe("Bearer re_test_key_123");

        const payload = JSON.parse(options.body);
        expect(payload.to).toEqual(["student@example.com"]);
        expect(payload.from).toBe("CampusFlow <noreply@campusflow.test>");
        expect(payload.html).not.toContain("<script>");
        expect(payload.html).toContain("&lt;script&gt;");
        expect(payload.html).toContain("FinCore &amp; Co");
    });

    test("Handles non-2xx API responses gracefully without throwing", async () => {
        process.env.RESEND_API_KEY = "re_test_key_123";
        resetEnvCache();

        global.fetch = jest.fn().mockResolvedValue({
            ok: false,
            status: 429,
        });

        const result = await sendApplicationStatusEmail({
            to: "student@example.com",
            studentName: "Amit",
            jobTitle: "SWE",
            companyName: "TCS Digital",
            status: "Selected",
        });

        expect(result).toEqual({ sent: false, reason: "Email API returned HTTP 429" });
    });
});

describe("Non-destructive & secure seed script", () => {
    test("Does NOT create any admin account when admin env vars are absent", async () => {
        const env = getEnv({ reload: true });
        const summary = await runSeed(env);

        expect(summary.adminCreated).toBe(false);
        const admins = await User.find({ role: "admin" });
        expect(admins).toHaveLength(0);
    });

    test("Rejects weak SEED_ADMIN_PASSWORD shorter than 12 characters", async () => {
        process.env.SEED_ADMIN_EMAIL = "admin@campus.edu";
        process.env.SEED_ADMIN_PASSWORD = "short";
        const env = getEnv({ reload: true });

        await expect(runSeed(env)).rejects.toThrow("at least 12 characters");
        const admins = await User.find({ role: "admin" });
        expect(admins).toHaveLength(0);
    });

    test("Creates admin strictly from env vars and is non-destructive + idempotent", async () => {
        // Pre-existing user that must NOT be deleted or overwritten by seed.js
        const existingHash = await bcrypt.hash("keep-my-password", 4);
        await User.create({
            name: "Existing Student",
            email: "existing@college.edu",
            password: existingHash,
            role: "student",
            branch: "MECH",
            cgpa: 7.9,
            graduationYear: 2026,
        });

        process.env.SEED_ADMIN_EMAIL = "director@campus.edu";
        process.env.SEED_ADMIN_PASSWORD = "Strong-Admin-Password-2026!";
        const env = getEnv({ reload: true });

        const firstRun = await runSeed(env);
        expect(firstRun.adminCreated).toBe(true);

        const countUsers1 = await User.countDocuments();
        const countCompanies1 = await Company.countDocuments();
        const countJobs1 = await Job.countDocuments();

        // Second run must NOT duplicate or delete anything
        const secondRun = await runSeed(env);
        expect(secondRun.adminCreated).toBe(false);

        expect(await User.countDocuments()).toBe(countUsers1);
        expect(await Company.countDocuments()).toBe(countCompanies1);
        expect(await Job.countDocuments()).toBe(countJobs1);

        // Pre-existing student is untouched
        const stillThere = await User.findOne({ email: "existing@college.edu" }).select("+password");
        expect(stillThere).toBeTruthy();
        expect(stillThere.name).toBe("Existing Student");
        expect(await bcrypt.compare("keep-my-password", stillThere.password)).toBe(true);
    });

    test("Skips demo students in production unless SEED_DEMO_STUDENTS=true", async () => {
        process.env.NODE_ENV = "production";
        process.env.SEED_ADMIN_EMAIL = "director@campus.edu";
        process.env.SEED_ADMIN_PASSWORD = "Strong-Admin-Password-2026!";
        process.env.SEED_DEMO_STUDENTS = "false";
        const env = getEnv({ reload: true });

        const summary = await runSeed(env);
        expect(summary.adminCreated).toBe(true);
        expect(summary.demoStudentsSeeded).toBe(false);

        const students = await User.find({ role: "student" });
        expect(students).toHaveLength(0);
    });
});
