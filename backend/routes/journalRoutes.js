import express from "express";

import {
  createJournalPost,
  getAllJournalPosts,
  getAdminJournalPosts,
  getJournalPostBySlug,
  updateJournalPost,
  deleteJournalPost,
  duplicateJournalPost,
  getJournalStats,
} from "../controllers/journalController.js";

import {
  protect,
  adminOnly,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Admin routes (declared before /:slug)
router.get("/admin/all", protect, adminOnly, getAdminJournalPosts);
router.post("/admin/:id/duplicate", protect, adminOnly, duplicateJournalPost);

// Public Routes
router.get("/", getAllJournalPosts);
router.get("/stats", getJournalStats);
router.get("/:slug", getJournalPostBySlug);

// Admin Protected Routes
router.post("/", protect, adminOnly, createJournalPost);
router.put("/:slug", protect, adminOnly, updateJournalPost);
router.delete("/:slug", protect, adminOnly, deleteJournalPost);

export default router;
