const Application = require("../models/Application");
const Job = require("../models/Job");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { evaluateEligibility } = require("../services/eligibilityService");
const { canTransitionStatus, getAllowedNextStatuses } = require("../utils/constants");
const { sendApplicationStatusEmail } = require("../services/emailService");
const { parsePagination, buildPaginationMeta } = require("../utils/pagination");

// Student applies for a job
const applyForJob = async (req, res, next) => {
    try {
        const { jobId } = req.body;

        const [job, student] = await Promise.all([
            Job.findById(jobId).populate("companyId", "name"),
            User.findById(req.user.id),
        ]);

        if (!job) {
            return next(new AppError(404, "Placement drive not found"));
        }

        if (!student) {
            return next(new AppError(404, "Student not found"));
        }

        // Single eligibility check shared with GET /api/eligibility/:jobId
        const eligibility = evaluateEligibility(student, job);
        if (!eligibility.eligible) {
            return next(
                new AppError(400, eligibility.reasons[0] || "Not eligible for this placement drive", {
                    reasons: eligibility.reasons,
                    checks: eligibility.checks,
                })
            );
        }

        // Pre-check duplicate (unique index also guarantees integrity under race conditions)
        const existingApplication = await Application.findOne({
            studentId: req.user.id,
            jobId,
        });

        if (existingApplication) {
            return next(new AppError(409, "You have already applied for this placement drive"));
        }

        const application = await Application.create({
            studentId: req.user.id,
            jobId,
            status: "Applied",
            statusHistory: [
                {
                    status: "Applied",
                    changedAt: new Date(),
                    changedBy: req.user.id,
                },
            ],
        });

        res.status(201).json({
            message: "Application submitted successfully",
            application,
        });
    } catch (error) {
        next(error);
    }
};

// Student views their applications (paginated)
const getMyApplications = async (req, res, next) => {
    try {
        const query = req.validatedQuery || req.query;
        const { page, limit, skip } = parsePagination(query, {
            page: 1,
            limit: 10,
            maxLimit: 100,
        });

        const filter = { studentId: req.user.id };
        if (query.status && query.status !== "ALL") {
            filter.status = query.status;
        }

        const [applications, total] = await Promise.all([
            Application.find(filter)
                .populate({
                    path: "jobId",
                    select: "title location salary deadline status companyId",
                    populate: { path: "companyId", select: "name industry" },
                })
                .sort({ appliedAt: -1 })
                .skip(skip)
                .limit(limit),
            Application.countDocuments(filter),
        ]);

        res.json({
            data: applications,
            pagination: buildPaginationMeta(total, page, limit),
        });
    } catch (error) {
        next(error);
    }
};

// Admin views applicants for a particular job (paginated)
const getJobApplications = async (req, res, next) => {
    try {
        const { jobId } = req.params;
        const query = req.validatedQuery || req.query;
        const { page, limit, skip } = parsePagination(query, {
            page: 1,
            limit: 20,
            maxLimit: 100,
        });

        const jobExists = await Job.exists({ _id: jobId });
        if (!jobExists) {
            return next(new AppError(404, "Placement drive not found"));
        }

        const filter = { jobId };
        if (query.status && query.status !== "ALL") {
            filter.status = query.status;
        }

        const [applications, total] = await Promise.all([
            Application.find(filter)
                .populate(
                    "studentId",
                    "name email branch cgpa cgpaVerified graduationYear skills placementStatus resume"
                )
                .populate(
                    "jobId",
                    "title location salary minimumCGPA status deadline"
                )
                .sort({ appliedAt: -1 })
                .skip(skip)
                .limit(limit),
            Application.countDocuments(filter),
        ]);

        const enriched = applications.map((app) => {
            const obj = app.toJSON();
            obj.allowedNextStatuses = getAllowedNextStatuses(app.status);
            return obj;
        });

        res.json({
            data: enriched,
            pagination: buildPaginationMeta(total, page, limit),
        });
    } catch (error) {
        next(error);
    }
};

// Admin updates application status with strict transition rules + email notification
const updateApplicationStatus = async (req, res, next) => {
    try {
        const { status: nextStatus } = req.body;

        const application = await Application.findById(req.params.id)
            .populate("studentId", "name email placementStatus")
            .populate({
                path: "jobId",
                select: "title companyId",
                populate: { path: "companyId", select: "name" },
            });

        if (!application) {
            return next(new AppError(404, "Application not found"));
        }

        const allowed = getAllowedNextStatuses(application.status);
        if (!canTransitionStatus(application.status, nextStatus)) {
            const hint =
                allowed.length > 0
                    ? `Allowed next statuses from '${application.status}': ${allowed.join(", ")}.`
                    : `No further status changes are allowed from '${application.status}'.`;
            return next(
                new AppError(
                    400,
                    `Invalid status transition from '${application.status}' to '${nextStatus}'. ${hint}`
                )
            );
        }

        application.status = nextStatus;
        application.statusHistory.push({
            status: nextStatus,
            changedAt: new Date(),
            changedBy: req.user.id,
        });
        await application.save();

        // Mark student as Placed once selected
        if (nextStatus === "Selected" && application.studentId) {
            await User.findByIdAndUpdate(application.studentId._id, {
                placementStatus: "Placed",
            });
        }

        let emailNotification = { sent: false, reason: "Missing recipient email" };
        if (application.studentId?.email) {
            emailNotification = await sendApplicationStatusEmail({
                to: application.studentId.email,
                studentName: application.studentId.name,
                jobTitle: application.jobId?.title || "Placement Drive",
                companyName: application.jobId?.companyId?.name || "Recruiting Company",
                status: nextStatus,
            });
        }

        const responseApp = application.toJSON();
        responseApp.allowedNextStatuses = getAllowedNextStatuses(application.status);

        res.json({
            message: "Application status updated successfully",
            application: responseApp,
            emailNotification,
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    applyForJob,
    getMyApplications,
    getJobApplications,
    updateApplicationStatus,
};
