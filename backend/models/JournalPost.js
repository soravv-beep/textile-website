import mongoose from "mongoose";

const authorSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      default: "Meera Rathore",
      trim: true,
    },
    role: {
      type: String,
      default: "Design Lead · Jaipur",
      trim: true,
    },
    avatar: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { _id: false }
);

const swatchSchema = new mongoose.Schema(
  {
    code: { type: String, trim: true, default: "" },
    name: { type: String, trim: true, default: "" },
    hex: { type: String, trim: true, default: "#C8421F" },
  },
  { _id: false }
);

const tocSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true },
    title: { type: String, trim: true },
  },
  { _id: false }
);

const sectionSchema = new mongoose.Schema(
  {
    id: { type: String, trim: true },
    heading: { type: String, required: true, trim: true },
    paragraphs: {
      type: [String],
      default: [],
    },
    quote: { type: String, default: "" },
    quoteAuthor: { type: String, default: "" },
    image: { type: String, default: "" },
    imageCaption: { type: String, default: "" },
  },
  { _id: false }
);

const journalPostSchema = new mongoose.Schema(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },

    to: {
      type: String,
      default: "",
    },

    label: {
      type: String,
      default: "",
      trim: true,
    },

    category: {
      type: String,
      required: true,
      trim: true,
      enum: [
        "Colour Guides",
        "Artisan Stories",
        "How It's Made",
        "Decor Ideas",
        "Care Tips",
      ],
    },

    title: {
      type: String,
      required: true,
      trim: true,
    },

    excerpt: {
      type: String,
      required: true,
      trim: true,
    },

    date: {
      type: String,
      default: () =>
        new Date().toLocaleDateString("en-US", {
          month: "long",
          day: "numeric",
          year: "numeric",
        }),
    },

    readMinutes: {
      type: Number,
      default: 5,
      min: 1,
      max: 60,
    },

    featured: {
      type: Boolean,
      default: false,
    },

    author: {
      type: authorSchema,
      default: () => ({}),
    },

    cover: {
      type: String,
      required: true,
      trim: true,
    },

    alt: {
      type: String,
      default: "",
    },

    tags: {
      type: [String],
      default: [],
    },

    productIds: {
      type: [String],
      default: [],
    },

    swatches: {
      type: [swatchSchema],
      default: [],
    },

    toc: {
      type: [tocSchema],
      default: [],
    },

    sections: {
      type: [sectionSchema],
      validate: {
        validator: (sections) => sections.length > 0,
        message: "At least one article section is required",
      },
    },
  },
  {
    timestamps: true,
  }
);

const JournalPost = mongoose.model("JournalPost", journalPostSchema);

export default JournalPost;