import express from "express";
import { registerUser, loginUser, } from "../controllers/authController.js";

import { getProfile } from "../controllers/userController.js";

import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

// User Signup
router.post("/register", registerUser);

// User Login
router.post("/login", loginUser);

// Get Logged-in User Profile
router.get("/profile", protect, getProfile);

export default router;