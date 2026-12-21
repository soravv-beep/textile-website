import mongoose from "mongoose";
import JournalPost from "../models/JournalPost.js";

const findPostByIdOrSlug = async (idOrSlug) => {
  if (mongoose.isValidObjectId(idOrSlug)) {
    const byId = await JournalPost.findById(idOrSlug);
    if (byId) return byId;
  }
  return JournalPost.findOne({ slug: String(idOrSlug).toLowerCase().trim() });
};

const normalizeJournalPayload = (body) => {
  const payload = { ...body };
  if (payload.slug) {
    payload.slug = String(payload.slug).toLowerCase().trim();
  }
  if (!payload.to && payload.slug) {
    payload.to = `/journal/${payload.slug}`;
  }
  if (!payload.alt && payload.title) {
    payload.alt = payload.title;
  }
  if (!payload.label && payload.category) {
    payload.label = payload.category;
  }
  if (!payload.author && (payload.authorName || payload.authorRole)) {
    payload.author = {
      name: payload.authorName || "WovenHaat Editorial",
      role: payload.authorRole || "Editorial team",
      avatar: payload.authorAvatar || "",
    };
  }
  if (Array.isArray(payload.sections) && !payload.toc?.length) {
    payload.toc = payload.sections
      .filter((s) => s?.heading)
      .map((s, idx) => ({ id: s.id || `section-${idx + 1}`, title: s.heading }));
  }
  return payload;
};

// CREATE JOURNAL POST
export const createJournalPost = async (req, res) => {
  try {
    const payload = normalizeJournalPayload(req.body);
    const { slug, title, excerpt, category, cover, sections, status } = payload;

    if (!title || !slug || !category) {
      return res.status(400).json({
        success: false,
        message: "Title, slug and category are required",
      });
    }

    const isDraft = status === "draft";
    if (!isDraft && (!excerpt || !cover)) {
      return res.status(400).json({
        success: false,
        message: "Excerpt and cover image are required to publish",
      });
    }

    if (!isDraft && (!Array.isArray(sections) || sections.length === 0)) {
      return res.status(400).json({
        success: false,
        message: "At least one article section is required",
      });
    }

    const existingPost = await JournalPost.findOne({ slug });

    if (existingPost) {
      return res.status(409).json({
        success: false,
        message: "This slug is already in use",
      });
    }

    const post = await JournalPost.create({
      ...payload,
      excerpt: excerpt || title,
      status: isDraft ? "draft" : "published",
    });

    return res.status(201).json({
      success: true,
      message: "Journal post created successfully",
      post,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET ALL JOURNAL POSTS (Public storefront — excludes drafts unless includeDrafts=true)
export const getAllJournalPosts = async (req, res) => {
  try {
    const { category, search, featured, includeDrafts } = req.query;

    const filter = {};

    if (includeDrafts !== "true") {
      filter.status = { $ne: "draft" };
    }

    if (category && category !== "All") {
      filter.category = category;
    }

    if (featured !== undefined) {
      filter.featured = featured === "true";
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { slug: { $regex: search, $options: "i" } },
        { category: { $regex: search, $options: "i" } },
      ];
    }

    const posts = await JournalPost.find(filter).sort({
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      totalPosts: posts.length,
      posts,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET ALL JOURNAL POSTS FOR ADMIN (includes drafts)
export const getAdminJournalPosts = async (req, res) => {
  try {
    const { category, status, search } = req.query;
    const filter = {};

    if (category && category !== "All") {
      filter.category = category;
    }

    if (status && status !== "All") {
      filter.status = status === "draft" ? "draft" : { $ne: "draft" };
    }

    if (search) {
      filter.$or = [
        { title: { $regex: search, $options: "i" } },
        { slug: { $regex: search, $options: "i" } },
        { category: { $regex: search, $options: "i" } },
      ];
    }

    const posts = await JournalPost.find(filter).sort({
      updatedAt: -1,
      createdAt: -1,
    });

    return res.status(200).json({
      success: true,
      totalPosts: posts.length,
      posts,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET SINGLE JOURNAL POST
export const getJournalPostBySlug = async (req, res) => {
  try {
    const post = await JournalPost.findOne({
      slug: req.params.slug,
      status: { $ne: "draft" },
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Journal post not found",
      });
    }

    return res.status(200).json({
      success: true,
      post,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// UPDATE JOURNAL POST
export const updateJournalPost = async (req, res) => {
  try {
    const existing = await findPostByIdOrSlug(req.params.slug || req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Journal post not found",
      });
    }

    const payload = normalizeJournalPayload(req.body);

    const post = await JournalPost.findByIdAndUpdate(existing._id, payload, {
      returnDocument: "after",
      runValidators: true,
    });

    return res.status(200).json({
      success: true,
      message: "Journal post updated successfully",
      post,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// DELETE JOURNAL POST
export const deleteJournalPost = async (req, res) => {
  try {
    const existing = await findPostByIdOrSlug(req.params.slug || req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Journal post not found",
      });
    }

    await JournalPost.findByIdAndDelete(existing._id);

    return res.status(200).json({
      success: true,
      message: "Journal post deleted successfully",
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// DUPLICATE JOURNAL POST
export const duplicateJournalPost = async (req, res) => {
  try {
    const source = await findPostByIdOrSlug(req.params.slug || req.params.id);

    if (!source) {
      return res.status(404).json({
        success: false,
        message: "Journal post not found",
      });
    }

    const baseSlug = `${source.slug}-copy`;
    let slug = baseSlug;
    let counter = 2;
    while (await JournalPost.exists({ slug })) {
      slug = `${baseSlug}-${counter}`;
      counter += 1;
    }

    const raw = source.toObject();
    delete raw._id;
    delete raw.createdAt;
    delete raw.updatedAt;

    const copy = await JournalPost.create({
      ...raw,
      title: `${source.title} (copy)`,
      slug,
      to: `/journal/${slug}`,
      status: "draft",
      featured: false,
    });

    return res.status(201).json({
      success: true,
      message: "Journal post duplicated as draft",
      post: copy,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// JOURNAL DASHBOARD STATS
export const getJournalStats = async (req, res) => {
  try {
    const [totalPosts, featuredPosts, categories] = await Promise.all([
      JournalPost.countDocuments(),
      JournalPost.countDocuments({ featured: true }),
      JournalPost.distinct("category"),
    ]);

    return res.status(200).json({
      success: true,
      stats: {
        totalPosts,
        featuredPosts,
        totalCategories: categories.length,
      },
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
