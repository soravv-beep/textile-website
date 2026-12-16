import JournalPost from "../models/JournalPost.js";

// CREATE JOURNAL POST
export const createJournalPost = async (req, res) => {
  try {
    const {
      slug,
      title,
      excerpt,
      category,
      cover,
      sections,
    } = req.body;

    if (!title || !slug || !excerpt || !category || !cover) {
      return res.status(400).json({
        success: false,
        message: "Title, slug, excerpt, category and cover are required",
      });
    }

    if (!Array.isArray(sections) || sections.length === 0) {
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
      ...req.body,
      slug: slug.toLowerCase().trim(),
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

// GET ALL JOURNAL POSTS
export const getAllJournalPosts = async (req, res) => {
  try {
    const { category, search, featured } = req.query;

    const filter = {};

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

// GET SINGLE JOURNAL POST
export const getJournalPostBySlug = async (req, res) => {
  try {
    const post = await JournalPost.findOne({
      slug: req.params.slug,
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
    const post = await JournalPost.findOneAndUpdate(
      { slug: req.params.slug },
      req.body,
      {
        returnDocument: "after",
        runValidators: true,
      }
    );

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Journal post not found",
      });
    }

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
    const post = await JournalPost.findOneAndDelete({
      slug: req.params.slug,
    });

    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Journal post not found",
      });
    }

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