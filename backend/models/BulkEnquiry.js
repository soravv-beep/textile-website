import mongoose from "mongoose";

const bulkEnquirySchema = new mongoose.Schema(
  {
    reference: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    company: {
      type: String,
      required: true,
      trim: true,
    },
    contactName: {
      type: String,
      required: true,
      trim: true,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    country: {
      type: String,
      required: true,
      trim: true,
    },
    businessType: {
      type: String,
      required: true,
      enum: [
        "Retailer / boutique",
        "Interior designer",
        "Hotel / hospitality",
        "Online brand",
        "Export / distributor",
        "Other",
      ],
    },
    productType: {
      type: String,
      required: true,
      enum: [
        "Rugs & dhurries",
        "Cushion covers",
        "Throws & blankets",
        "Table & kitchen linen",
        "Curtains & drapes",
        "Mixed / private label",
      ],
    },
    quantity: {
      type: Number,
      required: true,
      min: 50,
    },
    size: {
      type: String,
      required: true,
      trim: true,
    },
    material: {
      type: String,
      required: true,
      enum: [
        "Wool",
        "Cotton",
        "Jute",
        "Chenille",
        "Linen",
        "Silk blend",
        "Not sure yet",
      ],
    },
    colour: {
      type: String,
      default: "",
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true,
    },
    city: {
      type: String,
      required: true,
      trim: true,
    },
    deliveryCountry: {
      type: String,
      required: true,
      trim: true,
    },
    deadline: {
      type: Date,
      default: null,
    },
    samples: {
      type: Boolean,
      default: true,
    },
    source: {
      type: String,
      default: "bulk-orders-page",
    },
    file: {
      originalName: {
        type: String,
        default: "",
      },
      fileName: {
        type: String,
        default: "",
      },
      mimeType: {
        type: String,
        default: "",
      },
      size: {
        type: Number,
        default: 0,
      },
      path: {
        type: String,
        default: "",
      },
    },
    status: {
      type: String,
      enum: ["new", "contacted", "quoted", "won", "lost", "converted", "closed"],
      default: "new",
    },
    adminNotes: {
      type: String,
      default: "",
      trim: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
  },
  { timestamps: true }
);

const BulkEnquiry = mongoose.model("BulkEnquiry", bulkEnquirySchema);

export default BulkEnquiry;