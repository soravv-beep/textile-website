import mongoose from "mongoose";
import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Collection from "../models/Collection.js";

const escapeRegex = (str) => String(str).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const normalizeProductStatus = (status) => {
  if (status === "published" || status === "active") return "active";
  if (status === "draft") return "draft";
  if (status === "archived") return "archived";
  return undefined;
};

const findProductByIdOrSlug = async (idOrSlug) => {
  if (mongoose.isValidObjectId(idOrSlug)) {
    const byId = await Product.findById(idOrSlug);
    if (byId) return byId;
  }
  if (/^\d+$/.test(String(idOrSlug))) {
    const byCatalogId = await Product.findOne({ catalogId: Number(idOrSlug) });
    if (byCatalogId) return byCatalogId;
  }
  return Product.findOne({ slug: String(idOrSlug).toLowerCase().trim() });
};

const resolveProductPayload = async (body, { isUpdate = false } = {}) => {
  const payload = {};

  if (body.name !== undefined) payload.name = String(body.name).trim();
  if (body.slug !== undefined) payload.slug = String(body.slug).toLowerCase().trim();
  if (body.description !== undefined) payload.description = String(body.description);
  if (body.shortDescription !== undefined) {
    payload.shortDescription = String(body.shortDescription);
  }
  if (body.price !== undefined) payload.price = Number(body.price);

  const oldPriceVal = body.oldPrice ?? body.compareAtPrice;
  if (oldPriceVal !== undefined) {
    const parsedOld = oldPriceVal === null || oldPriceVal === "" ? null : Number(oldPriceVal);
    payload.oldPrice = Number.isFinite(parsedOld) && parsedOld > 0 ? parsedOld : null;
    payload.compareAtPrice = payload.oldPrice;
  }

  if (body.category !== undefined) {
    if (mongoose.isValidObjectId(body.category)) {
      payload.category = body.category;
    } else if (typeof body.category === "string" && body.category.trim()) {
      const catTerm = body.category.trim();
      const catDoc = await Category.findOne({
        $or: [
          { slug: catTerm.toLowerCase() },
          { name: new RegExp(`^${escapeRegex(catTerm)}$`, "i") },
        ],
      });
      if (catDoc) payload.category = catDoc._id;
    } else if (body.category === null || body.category === "") {
      payload.category = undefined;
    }
  }

  if (body.collection !== undefined) {
    if (mongoose.isValidObjectId(body.collection)) {
      payload.collection = body.collection;
    } else if (typeof body.collection === "string" && body.collection.trim()) {
      const colTerm = body.collection.trim();
      const colDoc = await Collection.findOne({
        $or: [
          { slug: colTerm.toLowerCase() },
          { name: new RegExp(`^${escapeRegex(colTerm)}$`, "i") },
        ],
      });
      if (colDoc) payload.collection = colDoc._id;
    } else if (body.collection === null || body.collection === "") {
      payload.collection = undefined;
    }
  }

  if (Array.isArray(body.images)) {
    const normalizedImages = body.images
      .map((img) =>
        typeof img === "string"
          ? { url: img, alt: payload.name || body.name || "" }
          : img && img.url
            ? { url: String(img.url), alt: String(img.alt || "") }
            : null
      )
      .filter(Boolean);
    payload.images = normalizedImages;
    if (normalizedImages[0]?.url && body.image === undefined) {
      payload.image = normalizedImages[0].url;
    }
    if (normalizedImages[1]?.url && body.altImage === undefined) {
      payload.altImage = normalizedImages[1].url;
    }
  }

  if (body.image !== undefined) payload.image = String(body.image || "");
  if (body.altImage !== undefined) payload.altImage = String(body.altImage || "");
  if (body.stock !== undefined) payload.stock = Math.max(0, Number(body.stock) || 0);
  if (body.sku !== undefined && String(body.sku).trim()) {
    payload.sku = String(body.sku).trim();
  }
  if (body.material !== undefined) payload.material = String(body.material);
  if (body.color !== undefined) payload.color = String(body.color);
  if (Array.isArray(body.colors)) payload.colors = body.colors;
  if (Array.isArray(body.sizes)) payload.sizes = body.sizes;
  if (body.sizePrices !== undefined && typeof body.sizePrices === "object") {
    payload.sizePrices = body.sizePrices;
  }
  if (body.badge !== undefined) {
    payload.badge = String(body.badge || "");
  } else if (Array.isArray(body.badges)) {
    payload.badge = String(body.badges[0] || "");
  }
  if (body.featured !== undefined) payload.featured = Boolean(body.featured);
  if (body.care !== undefined) {
    payload.care = String(body.care);
    payload.fabric = {
      ...(typeof body.fabric === "object" && body.fabric ? body.fabric : {}),
      material: payload.material || body.material || undefined,
      care: String(body.care),
    };
  } else if (body.fabric !== undefined) {
    payload.fabric = body.fabric;
  }
  if (body.seoTitle !== undefined) payload.seoTitle = String(body.seoTitle);
  if (body.seoDescription !== undefined) payload.seoDescription = String(body.seoDescription);
  if (body.catalogId !== undefined && Number.isFinite(Number(body.catalogId))) {
    payload.catalogId = Number(body.catalogId);
  }

  const normalizedStatus = normalizeProductStatus(body.status);
  if (normalizedStatus) {
    payload.status = normalizedStatus;
  } else if (!isUpdate) {
    payload.status = "active";
  }

  return payload;
};

// Get all active products (Public storefront)
export const getProducts = async (req, res) => {
  try {
    const {
      category,
      search,
      featured,
      page = 1,
      limit = 12,
    } = req.query;

    const filter = { status: "active" };

    if (category) {
      const categoryData = await Category.findOne({
        slug: category.toLowerCase(),
        status: "active",
      });

      if (!categoryData) {
        return res.status(200).json({
          success: true,
          total: 0,
          page: Math.max(1, Number(page) || 1),
          pages: 0,
          products: [],
        });
      }

      filter.category = categoryData._id;
    }

    if (featured === "true") {
      filter.featured = true;
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    const pageNumber = Math.max(1, Number(page) || 1);
    const limitNumber = Math.min(50, Math.max(1, Number(limit) || 12));

    const products = await Product.find(filter)
      .populate("category", "name slug")
      .populate("collection", "name slug")
      .sort({ createdAt: -1 })
      .skip((pageNumber - 1) * limitNumber)
      .limit(limitNumber);

    const total = await Product.countDocuments(filter);

    res.status(200).json({
      success: true,
      total,
      page: pageNumber,
      pages: Math.ceil(total / limitNumber),
      products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get all products including drafts & archived (Admin only)
export const getAdminProducts = async (req, res) => {
  try {
    const { status, category, search } = req.query;
    const filter = {};

    if (status && status !== "all") {
      const normalized = normalizeProductStatus(status);
      if (normalized) filter.status = normalized;
    }

    if (category && category !== "all") {
      if (mongoose.isValidObjectId(category)) {
        filter.category = category;
      } else {
        const catDoc = await Category.findOne({
          $or: [
            { slug: String(category).toLowerCase() },
            { name: new RegExp(`^${escapeRegex(category)}$`, "i") },
          ],
        });
        if (catDoc) filter.category = catDoc._id;
      }
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { slug: { $regex: search, $options: "i" } },
        { material: { $regex: search, $options: "i" } },
      ];
    }

    const products = await Product.find(filter)
      .populate("category", "name slug")
      .populate("collection", "name slug")
      .sort({ updatedAt: -1, createdAt: -1 });

    res.status(200).json({
      success: true,
      total: products.length,
      products,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Get single product
export const getProductById = async (req, res) => {
  try {
    const product = await Product.findOne({
      _id: req.params.id,
      status: "active",
    })
      .populate("category")
      .populate("collection");

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    res.status(200).json({
      success: true,
      product,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Create product (Admin only)
export const createProduct = async (req, res) => {
  try {
    const { name, description, price } = req.body;

    if (!name || price === undefined) {
      return res.status(400).json({
        success: false,
        message: "Name and price are required",
      });
    }

    const payload = await resolveProductPayload({
      ...req.body,
      description: description || req.body.shortDescription || name,
    });

    if (!payload.slug) {
      payload.slug = String(name)
        .toLowerCase()
        .trim()
        .replace(/['"]/g, "")
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");
    }

    const product = await Product.create(payload);
    await product.populate("category", "name slug");
    await product.populate("collection", "name slug");

    res.status(201).json({
      success: true,
      message: "Product created successfully",
      product,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Update product (Admin only)
export const updateProduct = async (req, res) => {
  try {
    const existing = await findProductByIdOrSlug(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const payload = await resolveProductPayload(req.body, { isUpdate: true });

    const product = await Product.findByIdAndUpdate(existing._id, payload, {
      new: true,
      runValidators: true,
    })
      .populate("category", "name slug")
      .populate("collection", "name slug");

    res.status(200).json({
      success: true,
      message: "Product updated successfully",
      product,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Delete product (Admin only)
export const deleteProduct = async (req, res) => {
  try {
    const existing = await findProductByIdOrSlug(req.params.id);

    if (!existing) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    await Product.findByIdAndDelete(existing._id);

    res.status(200).json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// Duplicate product (Admin only)
export const duplicateProduct = async (req, res) => {
  try {
    const source = await findProductByIdOrSlug(req.params.id);

    if (!source) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

    const baseSlug = `${source.slug}-copy`;
    let slug = baseSlug;
    let counter = 2;
    while (await Product.exists({ slug })) {
      slug = `${baseSlug}-${counter}`;
      counter += 1;
    }

    const raw = source.toObject();
    delete raw._id;
    delete raw.createdAt;
    delete raw.updatedAt;
    delete raw.catalogId;
    delete raw.sku;

    const copy = await Product.create({
      ...raw,
      name: `${source.name} (copy)`,
      slug,
      status: "draft",
    });

    await copy.populate("category", "name slug");
    await copy.populate("collection", "name slug");

    res.status(201).json({
      success: true,
      message: "Product duplicated as draft",
      product: copy,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Bulk update products (Admin only)
export const bulkUpdateProducts = async (req, res) => {
  try {
    const { ids, patch } = req.body;

    if (!Array.isArray(ids) || ids.length === 0 || !patch || typeof patch !== "object") {
      return res.status(400).json({
        success: false,
        message: "ids array and patch object are required",
      });
    }

    const normalizedPatch = await resolveProductPayload(patch, { isUpdate: true });
    const objectIds = ids.filter((id) => mongoose.isValidObjectId(id));
    const numericIds = ids
      .filter((id) => !mongoose.isValidObjectId(id) && /^\d+$/.test(String(id)))
      .map(Number);

    const filter = {
      $or: [
        ...(objectIds.length ? [{ _id: { $in: objectIds } }] : []),
        ...(numericIds.length ? [{ catalogId: { $in: numericIds } }] : []),
      ],
    };

    if (filter.$or.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid product identifiers provided",
      });
    }

    const result = await Product.updateMany(filter, { $set: normalizedPatch });

    res.status(200).json({
      success: true,
      message: "Products updated successfully",
      count: result.modifiedCount,
    });
  } catch (error) {
    res.status(400).json({
      success: false,
      message: error.message,
    });
  }
};

// Bulk delete products (Admin only)
export const bulkDeleteProducts = async (req, res) => {
  try {
    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({
        success: false,
        message: "ids array is required",
      });
    }

    const objectIds = ids.filter((id) => mongoose.isValidObjectId(id));
    const numericIds = ids
      .filter((id) => !mongoose.isValidObjectId(id) && /^\d+$/.test(String(id)))
      .map(Number);

    const filter = {
      $or: [
        ...(objectIds.length ? [{ _id: { $in: objectIds } }] : []),
        ...(numericIds.length ? [{ catalogId: { $in: numericIds } }] : []),
      ],
    };

    if (filter.$or.length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid product identifiers provided",
      });
    }

    const result = await Product.deleteMany(filter);

    res.status(200).json({
      success: true,
      message: "Products deleted successfully",
      count: result.deletedCount,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
