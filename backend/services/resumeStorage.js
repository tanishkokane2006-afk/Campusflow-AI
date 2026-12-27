const { Readable } = require("stream");
const mongoose = require("mongoose");
const AppError = require("../utils/AppError");

const BUCKET_NAME = "resumes";

const getBucket = () => {
    const db = mongoose.connection.db;
    if (!db || mongoose.connection.readyState !== 1) {
        throw new AppError(503, "Database connection unavailable for resume storage.");
    }
    return new mongoose.mongo.GridFSBucket(db, { bucketName: BUCKET_NAME });
};

const savePdfBuffer = ({ buffer, filename, metadata = {} }) => {
    return new Promise((resolve, reject) => {
        let bucket;
        try {
            bucket = getBucket();
        } catch (err) {
            return reject(err);
        }

        const uploadStream = bucket.openUploadStream(filename, {
            contentType: "application/pdf",
            metadata,
        });

        Readable.from(buffer)
            .pipe(uploadStream)
            .on("error", reject)
            .on("finish", () => resolve(uploadStream.id));
    });
};

const fileExistsInStorage = async (fileId) => {
    if (!fileId) return false;
    const bucket = getBucket();
    const files = await bucket.find({ _id: fileId }).limit(1).toArray();
    return files.length > 0;
};

const openPdfStream = (fileId) => {
    const bucket = getBucket();
    return bucket.openDownloadStream(fileId);
};

const deletePdf = async (fileId) => {
    if (!fileId) return;
    try {
        const bucket = getBucket();
        await bucket.delete(fileId);
    } catch {
        // Ignore if file was already removed
    }
};

module.exports = {
    BUCKET_NAME,
    savePdfBuffer,
    fileExistsInStorage,
    openPdfStream,
    deletePdf,
};
