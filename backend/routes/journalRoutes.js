import express from "express";

import {
  createJournalPost,
  getAllJournalPosts,
  getJournalPostBySlug,
  updateJournalPost,
  deleteJournalPost,
  getJournalStats,
} from "../controllers/journalController.js";

import {
  protect,
  adminOnly,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Public Routes
router.get("/", getAllJournalPosts);
router.get("/stats", getJournalStats);
router.get("/:slug", getJournalPostBySlug);

// Admin Protected Routes
router.post("/", protect, adminOnly, createJournalPost);
router.put("/:slug", protect, adminOnly, updateJournalPost);
router.delete("/:slug", protect, adminOnly, deleteJournalPost);

export default router;