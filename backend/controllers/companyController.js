const Company = require("../models/Company");
const Job = require("../models/Job");
const AppError = require("../utils/AppError");
const { parsePagination, buildPaginationMeta, escapeRegex } = require("../utils/pagination");

const createCompany = async (req, res, next) => {
    try {
        const { name, industry, website, description } = req.body;

        const company = await Company.create({
            name,
            industry,
            website,
            description,
        });

        res.status(201).json({
            message: "Company created successfully",
            company,
        });
    } catch (error) {
        next(error);
    }
};

const getCompanies = async (req, res, next) => {
    try {
        const query = req.validatedQuery || req.query;
        const { page, limit, skip } = parsePagination(query, {
            page: 1,
            limit: 12,
            maxLimit: 100,
        });

        const filter = {};
        if (query.search) {
            const regex = new RegExp(escapeRegex(query.search), "i");
            filter.$or = [{ name: regex }, { industry: regex }, { description: regex }];
        }

        const [companies, total] = await Promise.all([
            Company.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
            Company.countDocuments(filter),
        ]);

        res.json({
            data: companies,
            pagination: buildPaginationMeta(total, page, limit),
        });
    } catch (error) {
        next(error);
    }
};

const getCompanyById = async (req, res, next) => {
    try {
        const company = await Company.findById(req.params.id);
        if (!company) {
            return next(new AppError(404, "Company not found"));
        }
        res.json(company);
    } catch (error) {
        next(error);
    }
};

const updateCompany = async (req, res, next) => {
    try {
        const company = await Company.findByIdAndUpdate(req.params.id, req.body, {
            returnDocument: "after",
            runValidators: true,
        });

        if (!company) {
            return next(new AppError(404, "Company not found"));
        }

        res.json({
            message: "Company updated successfully",
            company,
        });
    } catch (error) {
        next(error);
    }
};

const deleteCompany = async (req, res, next) => {
    try {
        const company = await Company.findById(req.params.id);
        if (!company) {
            return next(new AppError(404, "Company not found"));
        }

        const linkedJobsCount = await Job.countDocuments({ companyId: company._id });
        if (linkedJobsCount > 0) {
            return next(
                new AppError(
                    409,
                    `Cannot delete company with ${linkedJobsCount} associated placement drive(s). Delete or reassign those drives first.`
                )
            );
        }

        await company.deleteOne();

        res.json({
            message: "Company deleted successfully",
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    createCompany,
    getCompanies,
    getCompanyById,
    updateCompany,
    deleteCompany,
};
