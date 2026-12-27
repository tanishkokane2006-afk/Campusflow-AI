const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const Company = require("../models/Company");
const Job = require("../models/Job");
const { getEnv } = require("../config/env");

const createUserWithToken = async (overrides = {}) => {
    const rawPassword = overrides.password || "password123";
    const hashedPassword = await bcrypt.hash(rawPassword, 4);

    const user = await User.create({
        name: "Test User",
        email: `user_${Math.random().toString(36).slice(2)}@example.com`,
        role: "student",
        branch: "CSE",
        cgpa: 8.5,
        cgpaVerified: false,
        graduationYear: 2026,
        skills: ["React", "Node.js", "Java", "SQL"],
        placementStatus: "Not Placed",
        ...overrides,
        password: hashedPassword,
    });

    const env = getEnv();
    const token = jwt.sign({ id: user._id.toString(), role: user.role }, env.JWT_SECRET, {
        expiresIn: "1h",
    });

    return { user, token, rawPassword };
};

const createCompany = async (overrides = {}) => {
    return Company.create({
        name: "Acme Tech",
        industry: "Software",
        website: "https://example.com",
        description: "Test recruiting partner",
        ...overrides,
    });
};

const createJob = async (companyId, overrides = {}) => {
    return Job.create({
        companyId,
        title: "Software Engineer",
        description: "Build reliable web applications and backend APIs in a collaborative team.",
        skills: ["React", "Node.js"],
        location: "Pune",
        salary: "8 LPA",
        minimumCGPA: 7.0,
        eligibleBranches: ["CSE", "IT"],
        deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        status: "open",
        allowPlacedStudents: false,
        requireVerifiedCGPA: false,
        ...overrides,
    });
};

module.exports = {
    createUserWithToken,
    createCompany,
    createJob,
};
