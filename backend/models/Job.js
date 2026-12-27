const mongoose = require("mongoose");

const jobSchema = new mongoose.Schema(
    {
        companyId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Company",
            required: true,
        },
        title: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 160,
        },
        description: {
            type: String,
            required: true,
            trim: true,
            minlength: 10,
            maxlength: 5000,
        },
        skills: {
            type: [String],
            default: [],
        },
        location: {
            type: String,
            required: true,
            trim: true,
            maxlength: 160,
        },
        salary: {
            type: String,
            trim: true,
            maxlength: 100,
        },
        minimumCGPA: {
            type: Number,
            required: true,
            min: [0, "Minimum CGPA must be between 0 and 10"],
            max: [10, "Minimum CGPA must be between 0 and 10"],
        },
        eligibleBranches: {
            type: [String],
            required: true,
            validate: {
                validator: (branches) => Array.isArray(branches) && branches.length > 0,
                message: "At least one eligible branch is required",
            },
        },
        deadline: {
            type: Date,
            required: true,
        },
        status: {
            type: String,
            enum: ["open", "closed"],
            default: "open",
        },
        allowPlacedStudents: {
            type: Boolean,
            default: false,
        },
        requireVerifiedCGPA: {
            type: Boolean,
            default: false,
        },
    },
    {
        timestamps: true,
        toJSON: {
            transform: (_doc, ret) => {
                delete ret.__v;
                return ret;
            },
        },
    }
);

jobSchema.index({ status: 1, deadline: 1 });
jobSchema.index({ companyId: 1 });

module.exports = mongoose.model("Job", jobSchema);
