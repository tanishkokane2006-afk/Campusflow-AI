const dotenv = require("dotenv");
const bcrypt = require("bcrypt");
dotenv.config();

const { getEnv } = require("./config/env");
const { connectDB, disconnectDB } = require("./config/db");
const User = require("./models/User");
const Company = require("./models/Company");
const Job = require("./models/Job");
const Application = require("./models/Application");

const daysFromNow = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000);

const findOrCreateUser = async (email, data) => {
    const existing = await User.findOne({ email });
    if (existing) {
        return { user: existing, created: false };
    }
    const created = await User.create({ email, ...data });
    return { user: created, created: true };
};

const findOrCreateCompany = async (name, data) => {
    const existing = await Company.findOne({ name });
    if (existing) {
        return existing;
    }
    return Company.create({ name, ...data });
};

const findOrCreateJob = async (companyId, title, data) => {
    const existing = await Job.findOne({ companyId, title });
    if (existing) {
        return existing;
    }
    return Job.create({ companyId, title, ...data });
};

/**
 * Strictly non-destructive, idempotent seed function.
 * - NEVER deletes, drops, or overwrites existing records.
 * - NEVER creates a public admin with a hardcoded/known password.
 *   Admin bootstrap requires explicit SEED_ADMIN_EMAIL + SEED_ADMIN_PASSWORD (min 12 chars).
 */
const runSeed = async (env) => {
    const summary = {
        adminCreated: false,
        adminSkippedReason: null,
        demoStudentsSeeded: false,
    };

    // 1. Optional secure admin bootstrap (env vars only — no default password)
    let admin = null;
    if (env.SEED_ADMIN_EMAIL && env.SEED_ADMIN_PASSWORD) {
        if (env.SEED_ADMIN_PASSWORD.length < 12) {
            throw new Error("SEED_ADMIN_PASSWORD must be at least 12 characters long.");
        }
        const normalizedAdminEmail = env.SEED_ADMIN_EMAIL.trim().toLowerCase();
        const existingAdmin = await User.findOne({ email: normalizedAdminEmail });
        if (existingAdmin) {
            admin = existingAdmin;
            summary.adminSkippedReason = "already exists";
        } else {
            const adminPassword = await bcrypt.hash(env.SEED_ADMIN_PASSWORD, 12);
            admin = await User.create({
                name: "Placement Administrator",
                email: normalizedAdminEmail,
                password: adminPassword,
                role: "admin",
                branch: "CSE",
                cgpa: 10,
                cgpaVerified: true,
                graduationYear: 2020,
                skills: ["Recruitment", "Operations"],
            });
            summary.adminCreated = true;
        }
    } else {
        summary.adminSkippedReason =
            "SEED_ADMIN_EMAIL and SEED_ADMIN_PASSWORD not provided";
    }

    // 2. Demo students & fake sample data
    // In production, demo students are opt-in via SEED_DEMO_STUDENTS=true.
    const shouldSeedDemoStudents =
        env.NODE_ENV !== "production" || Boolean(env.SEED_DEMO_STUDENTS);

    let student = null;
    let placedStudent = null;

    if (shouldSeedDemoStudents) {
        const rawDemoStudentPassword =
            env.DEMO_STUDENT_PASSWORD ||
            (env.NODE_ENV === "production" ? "" : "password123");

        if (env.NODE_ENV === "production" && rawDemoStudentPassword.length < 8) {
            throw new Error(
                "DEMO_STUDENT_PASSWORD (min 8 chars) is required when SEED_DEMO_STUDENTS=true in production."
            );
        }

        const studentPassword = await bcrypt.hash(rawDemoStudentPassword, 10);

        const s1 = await findOrCreateUser("student@example.com", {
            name: "Amit Sharma",
            password: studentPassword,
            role: "student",
            branch: "CSE",
            cgpa: 8.5,
            cgpaVerified: true,
            cgpaVerifiedAt: new Date(),
            cgpaVerifiedBy: admin ? admin._id : null,
            graduationYear: 2026,
            education: "B.Tech Computer Science",
            phone: "+91 9000000001",
            skills: ["React", "Node.js", "Java", "SQL", "TypeScript"],
            placementStatus: "Not Placed",
        });
        student = s1.user;

        await findOrCreateUser("priya@example.com", {
            name: "Priya Kulkarni",
            password: studentPassword,
            role: "student",
            branch: "IT",
            cgpa: 7.4,
            cgpaVerified: false,
            graduationYear: 2026,
            education: "B.Tech Information Technology",
            phone: "+91 9000000002",
            skills: ["Python", "SQL", "Django"],
            placementStatus: "Not Placed",
        });

        const s3 = await findOrCreateUser("rohan@example.com", {
            name: "Rohan Verma",
            password: studentPassword,
            role: "student",
            branch: "CSE",
            cgpa: 9.1,
            cgpaVerified: true,
            cgpaVerifiedAt: new Date(),
            cgpaVerifiedBy: admin ? admin._id : null,
            graduationYear: 2026,
            education: "B.Tech Computer Science",
            phone: "+91 9000000003",
            skills: ["Java", "Spring Boot", "SQL", "React", "Docker"],
            placementStatus: "Placed",
        });
        placedStudent = s3.user;
        summary.demoStudentsSeeded = true;
    }

    // 3. Demo companies (non-destructive)
    const tcs = await findOrCreateCompany("TCS Digital", {
        industry: "IT Services",
        website: "https://www.tcs.com",
        description: "Global IT services, consulting, and enterprise software engineering partner.",
    });

    const infosys = await findOrCreateCompany("Infosys Specialist", {
        industry: "Consulting & Software",
        website: "https://www.infosys.com",
        description: "Next-generation digital services and cloud transformation firm.",
    });

    const fincore = await findOrCreateCompany("FinCore Systems", {
        industry: "Fintech",
        website: "https://example.com",
        description: "Fictional demo fintech company building resilient payment APIs and analytics.",
    });

    // 4. Demo placement drives (non-destructive)
    const sweDrive = await findOrCreateJob(tcs._id, "Software Engineer", {
        description:
            "Build scalable fullstack web applications with React, Node.js, and relational databases. Collaborate in agile squads to ship reliable campus recruitment and enterprise products.",
        skills: ["Java", "React", "Node.js"],
        location: "Pune / Hyderabad",
        salary: "7.5 LPA",
        minimumCGPA: 7.0,
        eligibleBranches: ["CSE", "IT", "ENTC"],
        deadline: daysFromNow(30),
        status: "open",
        allowPlacedStudents: false,
        requireVerifiedCGPA: false,
    });

    await findOrCreateJob(infosys._id, "Cloud Backend Engineer", {
        description:
            "Design microservices, container orchestration workflows, and automated CI/CD pipelines on modern cloud infrastructure. Strong problem-solving and distributed systems foundations expected.",
        skills: ["Docker", "Node.js", "SQL"],
        location: "Bengaluru",
        salary: "9.5 LPA",
        minimumCGPA: 7.5,
        eligibleBranches: ["CSE", "IT"],
        deadline: daysFromNow(21),
        status: "open",
        allowPlacedStudents: false,
        requireVerifiedCGPA: true,
    });

    await findOrCreateJob(fincore._id, "Data Engineering Analyst", {
        description:
            "Develop ETL pipelines, data quality monitors, and executive dashboards for real-time transaction risk reporting using Python and SQL.",
        skills: ["Python", "SQL"],
        location: "Mumbai",
        salary: "8.0 LPA",
        minimumCGPA: 6.5,
        eligibleBranches: ["CSE", "IT", "ECE", "ENTC"],
        deadline: daysFromNow(14),
        status: "open",
        allowPlacedStudents: false,
        requireVerifiedCGPA: false,
    });

    await findOrCreateJob(fincore._id, "Embedded Systems Intern (Closed)", {
        description:
            "Previous cohort drive kept closed to demonstrate closed-drive enforcement in eligibility checks.",
        skills: ["C", "Embedded"],
        location: "Pune",
        salary: "4.5 LPA",
        minimumCGPA: 6.0,
        eligibleBranches: ["ENTC", "ECE"],
        deadline: daysFromNow(-5),
        status: "closed",
        allowPlacedStudents: false,
        requireVerifiedCGPA: false,
    });

    // 5. Sample application for placed demo student (insert-only via $setOnInsert)
    if (placedStudent) {
        const actorId = admin ? admin._id : placedStudent._id;
        await Application.findOneAndUpdate(
            { studentId: placedStudent._id, jobId: sweDrive._id },
            {
                $setOnInsert: {
                    studentId: placedStudent._id,
                    jobId: sweDrive._id,
                    status: "Selected",
                    appliedAt: daysFromNow(-12),
                    statusHistory: [
                        { status: "Applied", changedAt: daysFromNow(-12), changedBy: placedStudent._id },
                        { status: "Shortlisted", changedAt: daysFromNow(-9), changedBy: actorId },
                        { status: "Interview", changedAt: daysFromNow(-5), changedBy: actorId },
                        { status: "Selected", changedAt: daysFromNow(-2), changedBy: actorId },
                    ],
                },
            },
            { upsert: true }
        );
    }

    if (student && !student.cgpaVerifiedBy && admin) {
        student.cgpaVerifiedBy = admin._id;
        await student.save();
    }

    return summary;
};

const seedCLI = async () => {
    const env = getEnv();
    await connectDB(env.MONGO_URI);
    console.log("Connected to MongoDB (non-destructive seed — no existing data will be deleted).");

    const summary = await runSeed(env);

    console.log("\nSeed Summary:");
    if (summary.adminCreated) {
        console.log("  Admin: created from SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD");
    } else {
        console.log(`  Admin: skipped (${summary.adminSkippedReason})`);
    }
    if (summary.demoStudentsSeeded) {
        console.log("  Demo students: ensured (student@example.com, priya@example.com, rohan@example.com)");
    } else {
        console.log("  Demo students: skipped (set SEED_DEMO_STUDENTS=true to opt in during production)");
    }
    console.log("  Companies & Drives: ensured (non-destructive, existing records kept intact)");

    await disconnectDB();
    process.exit(0);
};

if (require.main === module) {
    seedCLI().catch(async (error) => {
        console.error("Seeding failed:", error.message);
        await disconnectDB();
        process.exit(1);
    });
}

module.exports = {
    runSeed,
};
