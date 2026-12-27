const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const validate = require("../middleware/validateMiddleware");
const {
    createResumeUpload,
    verifyPdfMagicBytes,
} = require("../middleware/uploadMiddleware");
const {
    updateProfileSchema,
    verifyCgpaSchema,
    idParamSchema,
    paginationQuerySchema,
} = require("../validators/schemas");
const {
    getProfile,
    updateProfile,
    uploadResume,
    downloadResume,
    listStudents,
    verifyStudentCgpa,
} = require("../controllers/userController");

router.get("/profile", protect, getProfile);
router.put(
    "/profile",
    protect,
    validate({ body: updateProfileSchema }),
    updateProfile
);

router.post(
    "/profile/resume",
    protect,
    authorize("student"),
    (req, res, next) => createResumeUpload()(req, res, next),
    verifyPdfMagicBytes,
    uploadResume
);

router.get("/profile/resume", protect, authorize("student"), downloadResume);

// Admin student management & CGPA verification
router.get(
    "/students",
    protect,
    authorize("admin"),
    validate({ query: paginationQuerySchema }),
    listStudents
);

router.get(
    "/:id/resume",
    protect,
    validate({ params: idParamSchema }),
    downloadResume
);

router.patch(
    "/:id/verify-cgpa",
    protect,
    authorize("admin"),
    validate({ params: idParamSchema, body: verifyCgpaSchema }),
    verifyStudentCgpa
);

module.exports = router;
