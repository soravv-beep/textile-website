import express from "express";

import {
  getProducts,
  getAdminProducts,
  getProductById,
  createProduct,
  updateProduct,
  deleteProduct,
  duplicateProduct,
  bulkUpdateProducts,
  bulkDeleteProducts,
} from "../controllers/productController.js";

import {
  protect,
  adminOnly,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// Admin routes (declared before /:id)
router.get("/admin/all", protect, adminOnly, getAdminProducts);
router.patch("/admin/bulk", protect, adminOnly, bulkUpdateProducts);
router.post("/admin/bulk-delete", protect, adminOnly, bulkDeleteProducts);
router.post("/admin/:id/duplicate", protect, adminOnly, duplicateProduct);

// Public routes
router.get("/", getProducts);
router.get("/:id", getProductById);

// Admin protected routes
router.post("/", protect, adminOnly, createProduct);
router.put("/:id", protect, adminOnly, updateProduct);
router.delete("/:id", protect, adminOnly, deleteProduct);

export default router;
