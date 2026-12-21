import express from "express";

import { protect, adminOnly } from "../middleware/authMiddleware.js";
import { getDashboardData } from "../controllers/dashboardController.js";
import {
  getAdminProducts,
  createProduct,
  updateProduct,
  deleteProduct,
  duplicateProduct,
  bulkUpdateProducts,
  bulkDeleteProducts,
} from "../controllers/productController.js";
import {
  getAdminCollections,
  createCollection,
  updateCollection,
  deleteCollection,
  duplicateCollection,
} from "../controllers/collectionController.js";
import {
  getAdminJournalPosts,
  createJournalPost,
  updateJournalPost,
  deleteJournalPost,
  duplicateJournalPost,
} from "../controllers/journalController.js";
import {
  getAllOrders,
  updateOrderStatus,
} from "../controllers/orderController.js";
import { updateBulkEnquiryStatus } from "../controllers/bulkEnquiryController.js";
import { updateContactEnquiryStatus } from "../controllers/contactEnquiryController.js";
import {
  getAdminEnquiries,
  getAdminUsers,
} from "../controllers/adminController.js";

const router = express.Router();

// Every /api/admin route requires a valid JWT with role === "admin"
router.use(protect, adminOnly);

// Dashboard analytics & KPIs
router.get("/dashboard", getDashboardData);

// Products
router.get("/products", getAdminProducts);
router.post("/products", createProduct);
router.patch("/products/bulk", bulkUpdateProducts);
router.post("/products/bulk-delete", bulkDeleteProducts);
router.post("/products/:id/duplicate", duplicateProduct);
router.put("/products/:id", updateProduct);
router.delete("/products/:id", deleteProduct);

// Collections
router.get("/collections", getAdminCollections);
router.post("/collections", createCollection);
router.post("/collections/:id/duplicate", duplicateCollection);
router.put("/collections/:id", updateCollection);
router.delete("/collections/:id", deleteCollection);

// Journal
router.get("/journal", getAdminJournalPosts);
router.post("/journal", createJournalPost);
router.post("/journal/:id/duplicate", duplicateJournalPost);
router.put("/journal/:id", updateJournalPost);
router.delete("/journal/:id", deleteJournalPost);

// Orders
router.get("/orders", getAllOrders);
router.patch("/orders/:id/status", updateOrderStatus);

// Enquiries (bulk + contact)
router.get("/enquiries", getAdminEnquiries);
router.patch("/enquiries/:id", updateBulkEnquiryStatus);
router.patch("/enquiries/:id/status", updateBulkEnquiryStatus);
router.patch("/contact-enquiries/:id", updateContactEnquiryStatus);

// Users
router.get("/users", getAdminUsers);

export default router;
