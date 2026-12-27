const User = require("../models/User");
const Job = require("../models/Job");
const AppError = require("../utils/AppError");
const { evaluateEligibility } = require("../services/eligibilityService");

const checkEligibility = async (req, res, next) => {
    try {
        const [student, job] = await Promise.all([
            User.findById(req.user.id),
            Job.findById(req.params.jobId).populate("companyId", "name"),
        ]);

        if (!student) {
            return next(new AppError(404, "Student not found"));
        }

        if (!job) {
            return next(new AppError(404, "Placement drive not found"));
        }

        const result = evaluateEligibility(student, job);
        res.json(result);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    checkEligibility,
};
