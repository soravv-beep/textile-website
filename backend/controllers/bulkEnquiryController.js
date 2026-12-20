import mongoose from "mongoose";
import BulkEnquiry from "../models/BulkEnquiry.js";

// Generate Enquiry Reference
const generateReference = () => {
  const date = new Date();
  const year = String(date.getFullYear()).slice(-2);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();

  return `WH-${year}${month}-${random}`;
};

// POST /api/bulk-enquiry
// Public: Submit Bulk Enquiry
export const createBulkEnquiry = async (req, res) => {
  try {
    let payload;

    try {
      payload = JSON.parse(req.body.payload || "{}");
    } catch {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry payload",
      });
    }

    // Honeypot: silently accept bot submissions without storing them
    if (payload.website?.trim()) {
      return res.status(201).json({
        success: true,
        reference: payload.reference || generateReference(),
      });
    }

    const requiredFields = [
      "company",
      "contactName",
      "email",
      "phone",
      "country",
      "businessType",
      "productType",
      "quantity",
      "size",
      "material",
      "city",
      "deliveryCountry",
    ];

    const missingFields = requiredFields.filter(
      (field) =>
        payload[field] === undefined ||
        payload[field] === null ||
        String(payload[field]).trim() === ""
    );

    if (missingFields.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required fields",
        missingFields,
      });
    }

    const email = String(payload.email).trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address",
      });
    }

    const phone = String(payload.phone).trim();

    if (!/^\+?[\d\s()-]{7,20}$/.test(phone)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid phone number",
      });
    }

    const quantity = Number(payload.quantity);

    if (!Number.isInteger(quantity) || quantity < 50) {
      return res.status(400).json({
        success: false,
        message: "Minimum order quantity is 50 pieces per design",
      });
    }

    let deadline = null;

    if (payload.deadline) {
      deadline = new Date(payload.deadline);

      if (Number.isNaN(deadline.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Invalid deadline date",
        });
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (deadline < today) {
        return res.status(400).json({
          success: false,
          message: "Deadline cannot be in the past",
        });
      }
    }

    const file = req.file
      ? {
          originalName: req.file.originalname,
          fileName: req.file.filename,
          mimeType: req.file.mimetype,
          size: req.file.size,
          path: req.file.path,
        }
      : {};

    const enquiry = await BulkEnquiry.create({
      reference: payload.reference || generateReference(),
      company: payload.company,
      contactName: payload.contactName,
      email,
      phone,
      country: payload.country,
      businessType: payload.businessType,
      productType: payload.productType,
      quantity,
      size: payload.size,
      material: payload.material,
      colour: payload.colour || "",
      notes: payload.notes || "",
      city: payload.city,
      deliveryCountry: payload.deliveryCountry,
      deadline,
      samples: payload.samples ?? true,
      source: "bulk-orders-page",
      file,
    });

    res.status(201).json({
      success: true,
      message: "Bulk enquiry submitted successfully",
      reference: enquiry.reference,
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Enquiry reference already exists",
      });
    }

    if (error.name === "ValidationError") {
      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET /api/bulk-enquiry/admin/all
// Admin: Get All Enquiries
export const getAllBulkEnquiries = async (req, res) => {
  try {
    const enquiries = await BulkEnquiry.find().sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      totalEnquiries: enquiries.length,
      enquiries,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET /api/bulk-enquiry/admin/:id
// Admin: Get Single Enquiry
export const getSingleBulkEnquiry = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry ID",
      });
    }

    const enquiry = await BulkEnquiry.findById(req.params.id);

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    res.status(200).json({
      success: true,
      enquiry,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// PATCH /api/bulk-enquiry/admin/:id/status
// Admin: Update Enquiry Status & Notes
export const updateBulkEnquiryStatus = async (req, res) => {
  try {
    const { status, adminNotes, notes } = req.body;

    const allowedStatuses = [
      "new",
      "contacted",
      "quoted",
      "won",
      "lost",
      "converted",
      "closed",
    ];

    if (status !== undefined && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry status",
      });
    }

    const idOrRef = req.params.id;
    const enquiry = mongoose.isValidObjectId(idOrRef)
      ? await BulkEnquiry.findById(idOrRef)
      : await BulkEnquiry.findOne({ reference: idOrRef });

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    if (status !== undefined) {
      enquiry.status = status;
    }
    if (adminNotes !== undefined) {
      enquiry.adminNotes = String(adminNotes);
    } else if (notes !== undefined) {
      enquiry.adminNotes = String(notes);
    }
    if (req.user?._id) {
      enquiry.updatedBy = req.user._id;
    }

    await enquiry.save();

    res.status(200).json({
      success: true,
      message: "Enquiry updated successfully",
      enquiry,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};