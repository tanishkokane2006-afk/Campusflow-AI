const mongoose = require("mongoose");
const { APPLICATION_STATUSES } = require("../utils/constants");

const statusHistorySchema = new mongoose.Schema(
    {
        status: {
            type: String,
            enum: APPLICATION_STATUSES,
            required: true,
        },
        changedAt: {
            type: Date,
            default: Date.now,
        },
        changedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
    },
    { _id: false }
);

const applicationSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        jobId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Job",
            required: true,
        },
        status: {
            type: String,
            enum: APPLICATION_STATUSES,
            default: "Applied",
        },
        appliedAt: {
            type: Date,
            default: Date.now,
        },
        statusHistory: {
            type: [statusHistorySchema],
            default: () => [{ status: "Applied", changedAt: new Date() }],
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

// Prevent duplicate applications at the database level
applicationSchema.index({ studentId: 1, jobId: 1 }, { unique: true });
applicationSchema.index({ jobId: 1, status: 1 });

module.exports = mongoose.model("Application", applicationSchema);
