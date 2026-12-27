const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 120,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
        },
        password: {
            type: String,
            required: true,
            select: false,
        },
        role: {
            type: String,
            enum: ["student", "admin"],
            default: "student",
        },
        skills: {
            type: [String],
            default: [],
        },
        education: {
            type: String,
            trim: true,
            maxlength: 200,
        },
        phone: {
            type: String,
            trim: true,
            maxlength: 30,
        },
        branch: {
            type: String,
            trim: true,
            uppercase: true,
            maxlength: 30,
        },
        cgpa: {
            type: Number,
            min: [0, "CGPA must be between 0 and 10"],
            max: [10, "CGPA must be between 0 and 10"],
        },
        cgpaVerified: {
            type: Boolean,
            default: false,
        },
        cgpaVerifiedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        cgpaVerifiedAt: {
            type: Date,
            default: null,
        },
        graduationYear: {
            type: Number,
            min: 2000,
            max: 2100,
        },
        resume: {
            type: String,
            default: null,
        },
        resumeFileId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null,
            select: false,
        },
        resumeMimeType: {
            type: String,
            default: null,
        },
        resumeSize: {
            type: Number,
            default: null,
        },
        resumeUploadedAt: {
            type: Date,
            default: null,
        },
        placementStatus: {
            type: String,
            enum: ["Not Placed", "Placed"],
            default: "Not Placed",
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform: (_doc, ret) => {
                delete ret.password;
                delete ret.resumeFileId;
                delete ret.__v;
                return ret;
            },
        },
    }
);

userSchema.index({ role: 1, branch: 1, placementStatus: 1 });

module.exports = mongoose.model("User", userSchema);
