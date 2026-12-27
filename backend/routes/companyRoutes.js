const express = require("express");
const router = express.Router();
const protect = require("../middleware/authMiddleware");
const authorize = require("../middleware/roleMiddleware");
const validate = require("../middleware/validateMiddleware");
const {
    createCompanySchema,
    updateCompanySchema,
    idParamSchema,
    paginationQuerySchema,
} = require("../validators/schemas");
const {
    createCompany,
    getCompanies,
    getCompanyById,
    updateCompany,
    deleteCompany,
} = require("../controllers/companyController");

router.post(
    "/",
    protect,
    authorize("admin"),
    validate({ body: createCompanySchema }),
    createCompany
);

router.get("/", protect, validate({ query: paginationQuerySchema }), getCompanies);

router.get("/:id", protect, validate({ params: idParamSchema }), getCompanyById);

router.put(
    "/:id",
    protect,
    authorize("admin"),
    validate({ params: idParamSchema, body: updateCompanySchema }),
    updateCompany
);

router.delete(
    "/:id",
    protect,
    authorize("admin"),
    validate({ params: idParamSchema }),
    deleteCompany
);

module.exports = router;
