import mongoose from "mongoose";
import Collection from "../models/Collection.js";

const normalizeCollectionPayload = (body) => {
  const payload = {};
  if (body.name !== undefined) payload.name = String(body.name).trim();
  if (body.slug !== undefined) payload.slug = String(body.slug).toLowerCase().trim();
  if (body.description !== undefined) payload.description = String(body.description);
  if (body.image !== undefined) payload.image = String(body.image);
  else if (body.banner !== undefined) payload.image = String(body.banner);
  if (Array.isArray(body.match)) payload.match = body.match;
  if (Array.isArray(body.productIds)) payload.productIds = body.productIds;
  if (body.order !== undefined) payload.order = Number(body.order) || 0;

  if (body.type !== undefined && ["category", "themed", "seasonal"].includes(body.type)) {
    payload.type = body.type;
  }

  if (body.group !== undefined && ["Themed", "Seasonal"].includes(body.group)) {
    payload.group = body.group;
  } else if (payload.type === "seasonal") {
    payload.group = "Seasonal";
  } else if (payload.type) {
    payload.group = "Themed";
  }

  if (body.status === "published" || body.status === "active") {
    payload.status = "active";
  } else if (body.status === "draft") {
    payload.status = "draft";
  }

  return payload;
};

const findCollectionByIdOrSlug = async (idOrSlug) => {
  if (mongoose.isValidObjectId(idOrSlug)) {
    const byId = await Collection.findById(idOrSlug);
    if (byId) return byId;
  }
  return Collection.findOne({ slug: String(idOrSlug).toLowerCase().trim() });
};

// Get all active collections (Public storefront)
export const getCollections = async (req, res) => {
  try {
    const collections = await Collection.find({ status: "active" })
      .sort({ order: 1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: collections.length,
      collections,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get all collections including drafts (Admin)
export const getAdminCollections = async (req, res) => {
  try {
    const collections = await Collection.find().sort({ order: 1, createdAt: -1 });

    res.status(200).json({
      success: true,
      count: collections.length,
      collections,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get single collection by slug
export const getCollectionBySlug = async (req, res) => {
  try {
    const collection = await Collection.findOne({
      slug: req.params.slug,
      status: "active",
    });

    if (!collection) {
      return res.status(404).json({
        success: false,
        message: "Collection not found",
      });
    }

    res.status(200).json({
      success: true,
      collection,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Create collection (Admin)
export const createCollection = async (req, res) => {
  try {
    const payload = normalizeCollectionPayload(req.body);

    if (!payload.name) {
      return res.status(400).json({
        success: false,
        message: "Collection name is required",
      });
    }

    if (!payload.slug) {
      payload.slug = payload.name
        .toLowerCase()
        .replace(/['"]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    }

    const existingCollection = await Collection.findOne({ slug: payload.slug });

    if (existingCollection) {
      return res.status(400).json({
        success: false,
        message: "Collection with this slug already exists",
      });
    }

    const collection = await Collection.create(payload);

    res.status(201).json({
      success: true,
      message: "Collection created successfully",
      collection,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Update collection (Admin)
export const updateCollection = async (req, res) => {
  try {
    const existing = await findCollectionByIdOrSlug(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Collection not found",
      });
    }

    const payload = normalizeCollectionPayload(req.body);

    const collection = await Collection.findByIdAndUpdate(
      existing._id,
      payload,
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      message: "Collection updated successfully",
      collection,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Delete collection (Admin)
export const deleteCollection = async (req, res) => {
  try {
    const existing = await findCollectionByIdOrSlug(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Collection not found",
      });
    }

    await Collection.findByIdAndDelete(existing._id);

    res.status(200).json({
      success: true,
      message: "Collection deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Duplicate collection (Admin)
export const duplicateCollection = async (req, res) => {
  try {
    const source = await findCollectionByIdOrSlug(req.params.id);

    if (!source) {
      return res.status(404).json({
        success: false,
        message: "Collection not found",
      });
    }

    const baseSlug = `${source.slug}-copy`;
    let slug = baseSlug;
    let counter = 2;
    while (await Collection.exists({ slug })) {
      slug = `${baseSlug}-${counter}`;
      counter += 1;
    }

    const raw = source.toObject();
    delete raw._id;
    delete raw.createdAt;
    delete raw.updatedAt;

    const copy = await Collection.create({
      ...raw,
      name: `${source.name} (copy)`,
      slug,
      status: "draft",
    });

    res.status(201).json({
      success: true,
      message: "Collection duplicated as draft",
      collection: copy,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
