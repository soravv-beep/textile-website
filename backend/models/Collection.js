
import mongoose from "mongoose";

const collectionSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },

    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },

    group: {
      type: String,
      enum: ["Themed", "Seasonal"],
      default: "Themed",
    },

    type: {
      type: String,
      enum: ["category", "themed", "seasonal"],
      default: "themed",
    },

    image: {
      type: String,
      default: "",
    },

    description: {
      type: String,
      default: "",
    },

    match: {
      type: [String],
      default: [],
    },

    productIds: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },

    order: {
      type: Number,
      default: 0,
    },

    status: {
      type: String,
      enum: ["active", "draft"],
      default: "active",
    },
  },
  { timestamps: true }
);

const Collection = mongoose.model("Collection", collectionSchema);

export default Collection;
