import express from "express";
import { getCart, addToCart, updateCartItem, removeCartItem, clearCart, } from "../controllers/cartController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// All cart routes require authentication
router.use(protect);

// Get User Cart
router.get("/", getCart);

// Add Product
router.post("/add", addToCart);

// Update Quantity
router.put("/update/:itemId", updateCartItem);

// Remove Product
router.delete("/remove/:itemId", removeCartItem);

// Clear Cart
router.delete("/clear", clearCart);

export default router;
