const path = require("path");
const multer = require("multer");
const { getEnv } = require("../config/env");
const AppError = require("../utils/AppError");

const pdfFileFilter = (_req, file, cb) => {
    const ext = path.extname(file.originalname || "").toLowerCase();
    const isPdfMime = file.mimetype === "application/pdf";
    const isPdfExt = ext === ".pdf";

    if (!isPdfMime || !isPdfExt) {
        return cb(new AppError(400, "Only PDF resume files (.pdf) are allowed."));
    }
    cb(null, true);
};

const createResumeUpload = () => {
    const env = getEnv();
    const maxBytes = env.MAX_UPLOAD_MB * 1024 * 1024;
    return multer({
        storage: multer.memoryStorage(),
        fileFilter: pdfFileFilter,
        limits: {
            fileSize: maxBytes,
            files: 1,
        },
    }).single("resume");
};

const verifyPdfMagicBytes = (req, _res, next) => {
    if (!req.file || !req.file.buffer) {
        return next(new AppError(400, "Please attach a PDF resume file under the 'resume' field."));
    }

    const signature = req.file.buffer.subarray(0, 5).toString("ascii");
    if (signature !== "%PDF-") {
        return next(new AppError(400, "Uploaded file is not a valid PDF document."));
    }
    next();
};

module.exports = {
    createResumeUpload,
    verifyPdfMagicBytes,
};
