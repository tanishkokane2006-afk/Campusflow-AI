const path = require("path");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { formatUser } = require("./authController");
const {
    savePdfBuffer,
    fileExistsInStorage,
    openPdfStream,
    deletePdf,
} = require("../services/resumeStorage");
const { parsePagination, buildPaginationMeta, escapeRegex } = require("../utils/pagination");

const getProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return next(new AppError(404, "User not found"));
        }

        res.json({
            user: formatUser(user),
        });
    } catch (error) {
        next(error);
    }
};

const updateProfile = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return next(new AppError(404, "User not found"));
        }

        const allowedFields = [
            "name",
            "phone",
            "education",
            "branch",
            "cgpa",
            "graduationYear",
            "skills",
        ];

        let cgpaChanged = false;
        for (const field of allowedFields) {
            if (req.body[field] !== undefined) {
                if (field === "cgpa" && user.cgpa !== req.body.cgpa) {
                    cgpaChanged = true;
                }
                user[field] = req.body[field];
            }
        }

        // Changing self-reported CGPA requires fresh admin verification
        if (cgpaChanged) {
            user.cgpaVerified = false;
            user.cgpaVerifiedBy = null;
            user.cgpaVerifiedAt = null;
        }

        await user.save();

        res.json({
            message: cgpaChanged
                ? "Profile updated. CGPA verification has been reset pending admin review."
                : "Profile updated successfully",
            user: formatUser(user),
        });
    } catch (error) {
        next(error);
    }
};

const uploadResume = async (req, res, next) => {
    let uploadedFileId = null;
    try {
        const user = await User.findById(req.user.id).select("+resumeFileId");
        if (!user) {
            return next(new AppError(404, "User not found"));
        }

        const safeOriginalName = path.basename(req.file.originalname || "resume.pdf").slice(0, 200);
        const oldFileId = user.resumeFileId;

        uploadedFileId = await savePdfBuffer({
            buffer: req.file.buffer,
            filename: safeOriginalName,
            metadata: {
                userId: user._id.toString(),
                originalName: safeOriginalName,
            },
        });

        user.resume = safeOriginalName;
        user.resumeFileId = uploadedFileId;
        user.resumeMimeType = "application/pdf";
        user.resumeSize = req.file.size;
        user.resumeUploadedAt = new Date();

        await user.save();

        if (oldFileId && String(oldFileId) !== String(uploadedFileId)) {
            await deletePdf(oldFileId);
        }

        res.json({
            message: "Resume uploaded successfully",
            user: formatUser(user),
        });
    } catch (error) {
        if (uploadedFileId) {
            await deletePdf(uploadedFileId);
        }
        next(error);
    }
};

const downloadResume = async (req, res, next) => {
    try {
        const targetId = req.validatedParams?.id || req.params.id || req.user.id;

        if (req.user.role !== "admin" && targetId !== req.user.id) {
            return next(new AppError(403, "Access denied"));
        }

        const user = await User.findById(targetId).select("+resumeFileId");
        if (!user || !user.resumeFileId) {
            return next(new AppError(404, "Resume not found for this student"));
        }

        const exists = await fileExistsInStorage(user.resumeFileId);
        if (!exists) {
            return next(new AppError(404, "Resume file is no longer available in storage"));
        }

        const downloadName = (user.resume || "resume.pdf").replace(/[^\w.\- ]/g, "_");
        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `inline; filename="${downloadName}"`);

        const stream = openPdfStream(user.resumeFileId);
        stream.on("error", () => {
            if (!res.headersSent) {
                next(new AppError(500, "Failed to stream resume from storage"));
            } else {
                res.end();
            }
        });
        stream.pipe(res);
    } catch (error) {
        next(error);
    }
};

const listStudents = async (req, res, next) => {
    try {
        const query = req.validatedQuery || req.query;
        const { page, limit, skip } = parsePagination(query, {
            page: 1,
            limit: 10,
            maxLimit: 100,
        });

        const filter = { role: "student" };

        if (query.search) {
            const regex = new RegExp(escapeRegex(query.search), "i");
            filter.$or = [{ name: regex }, { email: regex }, { branch: regex }];
        }
        if (query.branch && query.branch.toUpperCase() !== "ALL") {
            filter.branch = query.branch.toUpperCase();
        }
        if (query.verified === "true") {
            filter.cgpaVerified = true;
        } else if (query.verified === "false") {
            filter.cgpaVerified = false;
        }
        if (query.status && query.status !== "ALL") {
            filter.placementStatus = query.status;
        }

        const [students, total] = await Promise.all([
            User.find(filter)
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            User.countDocuments(filter),
        ]);

        res.json({
            data: students.map(formatUser),
            pagination: buildPaginationMeta(total, page, limit),
        });
    } catch (error) {
        next(error);
    }
};

const verifyStudentCgpa = async (req, res, next) => {
    try {
        const { id } = req.validatedParams || req.params;
        const { verified, cgpa } = req.body;

        const student = await User.findById(id);
        if (!student) {
            return next(new AppError(404, "Student not found"));
        }
        if (student.role !== "student") {
            return next(new AppError(400, "CGPA verification applies only to student accounts"));
        }

        if (cgpa !== undefined) {
            student.cgpa = cgpa;
        }

        student.cgpaVerified = verified;
        student.cgpaVerifiedBy = verified ? req.user.id : null;
        student.cgpaVerifiedAt = verified ? new Date() : null;

        await student.save();

        res.json({
            message: verified
                ? "Student CGPA verified successfully"
                : "Student CGPA verification revoked",
            user: formatUser(student),
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    getProfile,
    updateProfile,
    uploadResume,
    downloadResume,
    listStudents,
    verifyStudentCgpa,
};
