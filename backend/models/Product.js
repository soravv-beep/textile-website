import mongoose from "mongoose";

const productSchema = new mongoose.Schema(
  {
    catalogId: {
      type: Number,
      unique: true,
      sparse: true,
    },

    name: {
      type: String,
      required: true,
      trim: true,
    },

    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
    },

    description: {
      type: String,
      required: true,
    },

    shortDescription: {
      type: String,
      default: "",
    },

    price: {
      type: Number,
      required: true,
      min: 0,
    },

    oldPrice: {
      type: Number,
      default: null,
    },

    compareAtPrice: {
      type: Number,
      default: null,
    },

    rating: {
      type: Number,
      default: 0,
    },

    reviews: {
      type: Number,
      default: 0,
    },

    badge: {
      type: String,
      default: "",
    },

    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Category",
    },

    collection: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Collection",
    },

    images: [
      {
        url: String,
        alt: String,
      },
    ],

    image: {
      type: String,
      default: "",
    },

    altImage: {
      type: String,
      default: "",
    },

    imageKind: {
      type: String,
      default: "",
    },

    stock: {
      type: Number,
      default: 0,
      min: 0,
    },

    sku: {
      type: String,
      unique: true,
      sparse: true,
    },

    material: {
      type: String,
      default: "",
    },

    color: {
      type: String,
      default: "",
    },

    colors: [String],

    sizes: [String],

    sizePrices: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },

    sizeClass: {
      type: String,
      default: "",
    },

    productType: {
      type: String,
      default: "",
    },

    style: {
      type: String,
      default: "",
    },

    dmc: {
      type: String,
      default: "",
    },

    fabric: {
      material: String,
      weave: String,
      pile: String,
      weight: String,
      care: String,
    },

    featured: {
      type: Boolean,
      default: false,
    },

    care: {
      type: String,
      default: "",
    },

    seoTitle: {
      type: String,
      default: "",
    },

    seoDescription: {
      type: String,
      default: "",
    },

    status: {
      type: String,
      enum: ["active", "draft", "archived"],
      default: "active",
    },
  },
  {
    timestamps: true,
  }
);

const Product = mongoose.model("Product", productSchema);

export default Product;