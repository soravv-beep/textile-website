import express from "express";
import {
  createContactEnquiry,
  getAllContactEnquiries,
  getSingleContactEnquiry,
  updateContactEnquiryStatus,
} from "../controllers/contactEnquiryController.js";

import { protect, adminOnly } from "../middleware/authMiddleware.js";

const router = express.Router();

// Public route
router.post("/", createContactEnquiry);

// Admin routes
router.get("/admin/all", protect, adminOnly, getAllContactEnquiries);
router.get("/admin/:id", protect, adminOnly, getSingleContactEnquiry);
router.patch("/admin/:id/status", protect, adminOnly, updateContactEnquiryStatus);

export default router;
