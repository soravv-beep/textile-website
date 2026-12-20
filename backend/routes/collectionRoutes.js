import express from "express";

import {
  getCollections,
  getAdminCollections,
  getCollectionBySlug,
  createCollection,
  updateCollection,
  deleteCollection,
  duplicateCollection,
} from "../controllers/collectionController.js";

import {
  protect,
  adminOnly,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Admin routes (declared before /:slug)
router.get("/admin/all", protect, adminOnly, getAdminCollections);
router.post("/admin/:id/duplicate", protect, adminOnly, duplicateCollection);

// Public routes
router.get("/", getCollections);
router.get("/:slug", getCollectionBySlug);

// Admin routes
router.post("/", protect, adminOnly, createCollection);
router.put("/:id", protect, adminOnly, updateCollection);
router.delete("/:id", protect, adminOnly, deleteCollection);

export default router;
