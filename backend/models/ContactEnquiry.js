
import mongoose from "mongoose";

const contactEnquirySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      enum: ["Retail", "Bulk Order", "Custom Design", "Other"],
    },
    quantity: {
      type: Number,
      min: 1,
      validate: {
        validator: function (value) {
          return this.type === "Bulk Order"
            ? value !== undefined && value !== null
            : true;
        },
        message: "Quantity is required for bulk enquiries",
      },
    },
    organisation: {
      type: String,
      trim: true,
      default: "",
    },
    interest: {
      type: String,
      trim: true,
      default: "",
    },
    timeline: {
      type: String,
      trim: true,
      default: "",
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    source: {
      type: String,
      default: "contact-page",
      trim: true,
    },
    status: {
      type: String,
      enum: ["new", "contacted", "resolved", "closed"],
      default: "new",
    },
    adminNotes: {
      type: String,
      default: "",
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

const ContactEnquiry = mongoose.model(
  "ContactEnquiry",
  contactEnquirySchema
);

export default ContactEnquiry;
