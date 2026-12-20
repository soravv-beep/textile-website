
import ContactEnquiry from "../models/ContactEnquiry.js";

// @desc    Create contact enquiry
// @route   POST /api/contact-enquiry
// @access  Public
export const createContactEnquiry = async (req, res) => {
  try {
    const {
      name,
      email,
      phone,
      type,
      quantity,
      organisation,
      interest,
      timeline,
      message,
      website,
      source,
    } = req.body;

    // Honeypot spam protection
    if (website && website.trim()) {
      return res.status(201).json({
        success: true,
        message: "Enquiry submitted successfully",
      });
    }

    // Required field validation
    if (!name?.trim() || !email?.trim() || !phone?.trim() || !type || !message?.trim()) {
      return res.status(400).json({
        success: false,
        message: "Name, email, phone, type and message are required",
      });
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
      return res.status(400).json({
        success: false,
        message: "Please enter a valid email address",
      });
    }

    // Phone validation
    if (!/^[6-9]\d{9}$/.test(phone.trim())) {
      return res.status(400).json({
        success: false,
        message: "Enter a valid 10-digit Indian mobile number",
      });
    }

    // Enquiry type validation
    const allowedTypes = ["Retail", "Bulk Order", "Custom Design", "Other"];

    if (!allowedTypes.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry type",
      });
    }

    // Bulk quantity validation
    let parsedQuantity;

    if (type === "Bulk Order") {
      parsedQuantity = Number(quantity);

      if (
        quantity === undefined ||
        quantity === null ||
        quantity === "" ||
        !Number.isInteger(parsedQuantity) ||
        parsedQuantity < 1
      ) {
        return res.status(400).json({
          success: false,
          message: "A valid quantity above 0 is required for bulk enquiries",
        });
      }
    }

    const enquiry = await ContactEnquiry.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      phone: phone.trim(),
      type,
      ...(type === "Bulk Order" && { quantity: parsedQuantity }),
      organisation,
      interest,
      timeline,
      message: message.trim(),
      source: source || "contact-page",
    });

    return res.status(201).json({
      success: true,
      message: "Enquiry submitted successfully",
      enquiry,
    });
  } catch (error) {
    console.error("Create Contact Enquiry Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to submit enquiry",
    });
  }
};

// @desc    Get all contact enquiries
// @route   GET /api/contact-enquiry/admin/all
// @access  Admin
export const getAllContactEnquiries = async (req, res) => {
  try {
    const enquiries = await ContactEnquiry.find().sort({ createdAt: -1 });

    return res.status(200).json({
      success: true,
      totalEnquiries: enquiries.length,
      enquiries,
    });
  } catch (error) {
    console.error("Get Contact Enquiries Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch enquiries",
    });
  }
};

// @desc    Get single contact enquiry
// @route   GET /api/contact-enquiry/admin/:id
// @access  Admin
export const getSingleContactEnquiry = async (req, res) => {
  try {
    const { id } = req.params;

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry ID",
      });
    }

    const enquiry = await ContactEnquiry.findById(id);

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    return res.status(200).json({
      success: true,
      enquiry,
    });
  } catch (error) {
    console.error("Get Single Contact Enquiry Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch enquiry",
    });
  }
};

// @desc    Update contact enquiry status & notes
// @route   PATCH /api/contact-enquiry/admin/:id/status
// @access  Admin
export const updateContactEnquiryStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, adminNotes, notes } = req.body;

    const allowedStatuses = ["new", "contacted", "resolved", "closed"];

    if (!/^[0-9a-fA-F]{24}$/.test(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry ID",
      });
    }

    if (status !== undefined && !allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid enquiry status",
      });
    }

    const updates = {};
    if (status !== undefined) updates.status = status;
    if (adminNotes !== undefined) updates.adminNotes = String(adminNotes);
    else if (notes !== undefined) updates.adminNotes = String(notes);

    const enquiry = await ContactEnquiry.findByIdAndUpdate(
      id,
      updates,
      { new: true, runValidators: true }
    );

    if (!enquiry) {
      return res.status(404).json({
        success: false,
        message: "Enquiry not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Enquiry status updated successfully",
      enquiry,
    });
  } catch (error) {
    console.error("Update Contact Enquiry Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update enquiry status",
    });
  }
};
