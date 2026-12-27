const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { getEnv } = require("../config/env");
const AppError = require("../utils/AppError");

const formatUser = (user) => ({
    id: user._id,
    _id: user._id,
    name: user.name,
    email: user.email,
    role: user.role,
    branch: user.branch,
    cgpa: user.cgpa,
    cgpaVerified: Boolean(user.cgpaVerified),
    cgpaVerifiedAt: user.cgpaVerifiedAt || null,
    graduationYear: user.graduationYear,
    skills: user.skills || [],
    education: user.education || "",
    phone: user.phone || "",
    resume: user.resume || null,
    resumeUploadedAt: user.resumeUploadedAt || null,
    placementStatus: user.placementStatus || "Not Placed",
});

const registerUser = async (req, res, next) => {
    try {
        const {
            name,
            email,
            password,
            branch,
            cgpa,
            graduationYear,
            skills,
            education,
            phone,
        } = req.body;

        const existingUser = await User.findOne({ email });
        if (existingUser) {
            return next(new AppError(409, "An account with this email already exists"));
        }

        const hashedPassword = await bcrypt.hash(password, 10);

        const user = await User.create({
            name,
            email,
            password: hashedPassword,
            role: "student",
            branch,
            cgpa,
            cgpaVerified: false,
            graduationYear,
            skills: skills || [],
            education,
            phone,
        });

        res.status(201).json({
            message: "User registered successfully",
            user: formatUser(user),
        });
    } catch (error) {
        next(error);
    }
};

const loginUser = async (req, res, next) => {
    try {
        const { email, password } = req.body;

        const user = await User.findOne({ email }).select("+password");
        if (!user) {
            return next(new AppError(401, "Invalid email or password"));
        }

        const isPasswordCorrect = await bcrypt.compare(password, user.password);
        if (!isPasswordCorrect) {
            return next(new AppError(401, "Invalid email or password"));
        }

        const env = getEnv();
        const token = jwt.sign(
            {
                id: user._id.toString(),
                role: user.role,
            },
            env.JWT_SECRET,
            {
                expiresIn: env.JWT_EXPIRES_IN,
            }
        );

        res.json({
            message: "Login successful",
            token,
            user: formatUser(user),
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    registerUser,
    loginUser,
    formatUser,
};
