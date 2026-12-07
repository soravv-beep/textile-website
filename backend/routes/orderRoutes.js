
import express from "express";

import {
  placeOrder,
  getMyOrders,
  getSingleOrder,
  cancelOrder,
  getAllOrders,
  updateOrderStatus,
} from "../controllers/orderController.js";

import {
  protect,
  adminOnly,
} from "../middleware/authMiddleware.js";

const router = express.Router();

// All order routes require authentication
router.use(protect);

// Customer routes
router.post("/", placeOrder);
router.get("/my", getMyOrders);
router.patch("/:id/cancel", cancelOrder);
router.get("/:id", getSingleOrder);

// Admin routes
router.get("/admin/all", adminOnly, getAllOrders);
router.patch("/admin/:id/status", adminOnly, updateOrderStatus);

export default router;
