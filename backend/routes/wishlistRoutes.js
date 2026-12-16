import express from "express";

import {
  getWishlist,
  addToWishlist,
  toggleWishlist,
  removeFromWishlist,
  clearWishlist,
} from "../controllers/wishlistController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// All wishlist routes require login
router.use(protect);

router.get("/", getWishlist);

router.post("/add", addToWishlist);

router.post("/toggle", toggleWishlist);

router.delete("/remove/:identifier", removeFromWishlist);

router.delete("/clear", clearWishlist);

export default router;