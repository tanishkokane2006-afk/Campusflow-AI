const Job = require("../models/Job");
const Company = require("../models/Company");
const Application = require("../models/Application");
const AppError = require("../utils/AppError");
const { parsePagination, buildPaginationMeta, escapeRegex } = require("../utils/pagination");

const createJob = async (req, res, next) => {
    try {
        const company = await Company.findById(req.body.companyId);
        if (!company) {
            return next(new AppError(404, "Referenced company not found"));
        }

        const job = await Job.create(req.body);
        const populated = await job.populate("companyId", "name industry website");

        res.status(201).json({
            message: "Placement drive created successfully",
            job: populated,
        });
    } catch (error) {
        next(error);
    }
};

const getJobs = async (req, res, next) => {
    try {
        const query = req.validatedQuery || req.query;
        const { page, limit, skip } = parsePagination(query, {
            page: 1,
            limit: 10,
            maxLimit: 100,
        });

        const filter = {};

        if (query.branch && query.branch.toUpperCase() !== "ALL") {
            filter.eligibleBranches = query.branch.toUpperCase();
        }

        if (query.status && ["open", "closed"].includes(query.status)) {
            filter.status = query.status;
        }

        if (query.search) {
            const regex = new RegExp(escapeRegex(query.search), "i");
            const matchingCompanies = await Company.find({ name: regex }).select("_id");
            const companyIds = matchingCompanies.map((c) => c._id);

            filter.$or = [
                { title: regex },
                { location: regex },
                { description: regex },
                { skills: regex },
                ...(companyIds.length > 0 ? [{ companyId: { $in: companyIds } }] : []),
            ];
        }

        const [jobs, total] = await Promise.all([
            Job.find(filter)
                .populate("companyId", "name industry website")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Job.countDocuments(filter),
        ]);

        res.json({
            data: jobs,
            pagination: buildPaginationMeta(total, page, limit),
        });
    } catch (error) {
        next(error);
    }
};

const getJobById = async (req, res, next) => {
    try {
        const job = await Job.findById(req.params.id).populate(
            "companyId",
            "name industry website description"
        );
        if (!job) {
            return next(new AppError(404, "Placement drive not found"));
        }
        res.json(job);
    } catch (error) {
        next(error);
    }
};

const updateJob = async (req, res, next) => {
    try {
        if (req.body.companyId) {
            const company = await Company.findById(req.body.companyId);
            if (!company) {
                return next(new AppError(404, "Referenced company not found"));
            }
        }

        const job = await Job.findByIdAndUpdate(req.params.id, req.body, {
            returnDocument: "after",
            runValidators: true,
        }).populate("companyId", "name industry website");

        if (!job) {
            return next(new AppError(404, "Placement drive not found"));
        }

        res.json({
            message: "Placement drive updated successfully",
            job,
        });
    } catch (error) {
        next(error);
    }
};

const updateJobStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        const job = await Job.findByIdAndUpdate(
            req.params.id,
            { status },
            { returnDocument: "after", runValidators: true }
        ).populate("companyId", "name industry website");

        if (!job) {
            return next(new AppError(404, "Placement drive not found"));
        }

        res.json({
            message: `Placement drive ${status === "closed" ? "closed" : "reopened"} successfully`,
            job,
        });
    } catch (error) {
        next(error);
    }
};

const deleteJob = async (req, res, next) => {
    try {
        const job = await Job.findById(req.params.id);
        if (!job) {
            return next(new AppError(404, "Placement drive not found"));
        }

        await Application.deleteMany({ jobId: job._id });
        await job.deleteOne();

        res.json({
            message: "Placement drive deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};

const getAnalyticsSummary = async (_req, res, next) => {
    try {
        const [
            totalStudents,
            placedStudents,
            verifiedStudents,
            totalCompanies,
            openDrives,
            closedDrives,
            totalApplications,
            statusBreakdown,
            branchStats,
        ] = await Promise.all([
            require("../models/User").countDocuments({ role: "student" }),
            require("../models/User").countDocuments({ role: "student", placementStatus: "Placed" }),
            require("../models/User").countDocuments({ role: "student", cgpaVerified: true }),
            Company.countDocuments(),
            Job.countDocuments({ status: "open" }),
            Job.countDocuments({ status: "closed" }),
            Application.countDocuments(),
            Application.aggregate([
                { $group: { _id: "$status", count: { $sum: 1 } } },
            ]),
            require("../models/User").aggregate([
                { $match: { role: "student" } },
                {
                    $group: {
                        _id: { $ifNull: ["$branch", "UNKNOWN"] },
                        total: { $sum: 1 },
                        placed: {
                            $sum: {
                                $cond: [{ $eq: ["$placementStatus", "Placed"] }, 1, 0],
                            },
                        },
                    },
                },
                { $sort: { _id: 1 } },
            ]),
        ]);

        const applicationsByStatus = {};
        for (const item of statusBreakdown) {
            applicationsByStatus[item._id] = item.count;
        }

        const placementRate =
            totalStudents > 0 ? Number(((placedStudents / totalStudents) * 100).toFixed(1)) : 0;

        res.json({
            overview: {
                totalStudents,
                placedStudents,
                verifiedStudents,
                placementRate,
                totalCompanies,
                openDrives,
                closedDrives,
                totalDrives: openDrives + closedDrives,
                totalApplications,
            },
            applicationsByStatus,
            branchMetrics: branchStats.map((item) => ({
                branch: item._id,
                total: item.total,
                placed: item.placed,
                rate:
                    item.total > 0
                        ? `${((item.placed / item.total) * 100).toFixed(1)}%`
                        : "0.0%",
            })),
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createJob,
    getJobs,
    getJobById,
    updateJob,
    updateJobStatus,
    deleteJob,
    getAnalyticsSummary,
};
