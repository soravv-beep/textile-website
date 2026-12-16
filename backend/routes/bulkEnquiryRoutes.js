import express from "express";

import {
  createBulkEnquiry,
  getAllBulkEnquiries,
  getSingleBulkEnquiry,
  updateBulkEnquiryStatus,
} from "../controllers/bulkEnquiryController.js";

import {
  protect,
  adminOnly,
} from "../middleware/authMiddleware.js";

import {
  uploadBulkEnquiryFile,
} from "../middleware/uploadMiddleware.js";

const router = express.Router();

// Public Route: Submit Bulk Enquiry
router.post("/", (req, res, next) => {
  uploadBulkEnquiryFile(req, res, (error) => {
    if (error) {
      return res.status(400).json({
        success: false,
        message: error.code === "LIMIT_FILE_SIZE"
          ? "File size cannot exceed 10 MB"
          : error.message,
      });
    }

    next();
  });
}, createBulkEnquiry);

// Admin Routes
router.get("/admin/all", protect, adminOnly, getAllBulkEnquiries);

router.get("/admin/:id", protect, adminOnly, getSingleBulkEnquiry);

router.patch(
  "/admin/:id/status",
  protect,
  adminOnly,
  updateBulkEnquiryStatus
);

export default router;