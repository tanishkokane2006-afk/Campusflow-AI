const User = require("../models/User");
const Job = require("../models/Job");
const AppError = require("../utils/AppError");
const { generateInterviewQuestions } = require("../services/aiService");

const createInterviewQuestions = async (req, res, next) => {
    try {
        const student = await User.findById(req.user.id);
        if (!student) {
            return next(new AppError(404, "Student not found"));
        }

        let role = req.body.role;
        let company = req.body.company;
        let jobDescription = req.body.jobDescription;
        let requiredSkills = req.body.requiredSkills || [];

        if (req.body.jobId) {
            const job = await Job.findById(req.body.jobId).populate("companyId", "name");
            if (!job) {
                return next(new AppError(404, "Placement drive not found"));
            }
            role = job.title;
            company = job.companyId?.name || company || "Recruiting Company";
            jobDescription = job.description;
            requiredSkills = job.skills || [];
        }

        const result = await generateInterviewQuestions({
            role,
            company,
            jobDescription,
            requiredSkills,
            studentSkills: student.skills || [],
            studentBranch: student.branch || "",
        });

        res.json({
            role,
            company: company || "Recruiting Company",
            provider: result.provider,
            model: result.model,
            questions: result.questions,
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createInterviewQuestions,
};
