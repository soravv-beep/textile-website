import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";

// Upload Directory
const uploadDirectory = path.join(
  process.cwd(),
  "uploads",
  "bulk-enquiries"
);

// Create directory if it does not exist
fs.mkdirSync(uploadDirectory, { recursive: true });

// Allowed File Types
const allowedMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
];

// Storage Configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDirectory);
  },

  filename: (req, file, cb) => {
    const extension = path.extname(file.originalname).toLowerCase();
    const uniqueName = `${crypto.randomUUID()}${extension}`;

    cb(null, uniqueName);
  },
});

// File Validation
const fileFilter = (req, file, cb) => {
  if (!allowedMimeTypes.includes(file.mimetype)) {
    return cb(
      new Error("Only JPG, PNG, WEBP and PDF files are allowed")
    );
  }

  cb(null, true);
};

// Multer Configuration
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 1,
  },
});

// Single File Upload
export const uploadBulkEnquiryFile = upload.single("file");