import mongoose from "mongoose";
import Wishlist from "../models/Wishlist.js";
import Product from "../models/Product.js";

// Find product using MongoDB ID, catalog ID or slug
const findProduct = async (identifier) => {
  if (!identifier) return null;

  const conditions = [
    { slug: identifier },
  ];

  if (mongoose.Types.ObjectId.isValid(identifier)) {
    conditions.push({
      _id: identifier,
    });
  }

  if (/^\d+$/.test(String(identifier))) {
    conditions.push({
      catalogId: Number(identifier),
    });
  }

  return Product.findOne({
    $or: conditions,
    status: "active",
  });
};

// Get or create user's wishlist
const getOrCreateWishlist = async (userId) => {
  let wishlist = await Wishlist.findOne({ user: userId });

  if (!wishlist) {
    wishlist = await Wishlist.create({
      user: userId,
      items: [],
    });
  }

  return wishlist;
};

// Convert database product into wishlist item
const createWishlistItem = (product) => {
  const firstImage = product.images?.[0];

  const image =
    product.image ||
    (typeof firstImage === "string"
      ? firstImage
      : firstImage?.url) ||
    null;

  return {
    product: product._id,
    id: String(product.catalogId ?? product._id),
    slug: product.slug,
    name: product.name,
    price: product.price,
    oldPrice:
      product.oldPrice ??
      product.compareAtPrice ??
      null,
    image,
    variant: null,
    itemNo:
      product.sku ||
      (product.catalogId
        ? `962${String(product.catalogId).padStart(4, "0")}`
        : null),
    stock: product.stock ?? 0,
    deliveryDays: "4-7 working days",
    addedAt: new Date(),
  };
};

// GET /api/wishlist
export const getWishlist = async (req, res) => {
  try {
    const wishlist = await getOrCreateWishlist(req.user._id);

    res.status(200).json({
      success: true,
      totalItems: wishlist.items.length,
      wishlist,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// POST /api/wishlist/add
export const addToWishlist = async (req, res) => {
  try {
    const { id, slug } = req.body;
    const identifier = id || slug;

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message: "Product ID or slug is required",
      });
    }

    const product = await findProduct(identifier);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found or unavailable",
      });
    }

    const wishlist = await getOrCreateWishlist(req.user._id);

    const alreadyExists = wishlist.items.some(
      (item) =>
        item.slug === product.slug ||
        item.product.toString() === product._id.toString()
    );

    if (alreadyExists) {
      return res.status(200).json({
        success: true,
        message: "Product is already in wishlist",
        totalItems: wishlist.items.length,
        wishlist,
      });
    }

    wishlist.items.push(createWishlistItem(product));

    await wishlist.save();

    res.status(201).json({
      success: true,
      message: "Product added to wishlist",
      totalItems: wishlist.items.length,
      wishlist,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// POST /api/wishlist/toggle
export const toggleWishlist = async (req, res) => {
  try {
    const { id, slug } = req.body;
    const identifier = id || slug;

    if (!identifier) {
      return res.status(400).json({
        success: false,
        message: "Product ID or slug is required",
      });
    }

    const product = await findProduct(identifier);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found or unavailable",
      });
    }

    const wishlist = await getOrCreateWishlist(req.user._id);

    const existingIndex = wishlist.items.findIndex(
      (item) =>
        item.slug === product.slug ||
        item.product.toString() === product._id.toString()
    );

    let message;

    if (existingIndex !== -1) {
      wishlist.items.splice(existingIndex, 1);
      message = "Product removed from wishlist";
    } else {
      wishlist.items.push(createWishlistItem(product));
      message = "Product added to wishlist";
    }

    await wishlist.save();

    res.status(200).json({
      success: true,
      message,
      totalItems: wishlist.items.length,
      wishlist,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// DELETE /api/wishlist/remove/:identifier
export const removeFromWishlist = async (req, res) => {
  try {
    const { identifier } = req.params;

    const wishlist = await getOrCreateWishlist(req.user._id);

    const product = await findProduct(identifier);

    const initialLength = wishlist.items.length;

    wishlist.items = wishlist.items.filter((item) => {
      const matchesSlug = item.slug === identifier;

      const matchesProduct =
        product &&
        item.product.toString() === product._id.toString();

      const matchesId =
        item.product.toString() === identifier;

      return !(
        matchesSlug ||
        matchesProduct ||
        matchesId
      );
    });

    if (initialLength === wishlist.items.length) {
      return res.status(404).json({
        success: false,
        message: "Product not found in wishlist",
      });
    }

    await wishlist.save();

    res.status(200).json({
      success: true,
      message: "Product removed from wishlist",
      totalItems: wishlist.items.length,
      wishlist,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// DELETE /api/wishlist/clear
export const clearWishlist = async (req, res) => {
  try {
    const wishlist = await getOrCreateWishlist(req.user._id);

    wishlist.items = [];

    await wishlist.save();

    res.status(200).json({
      success: true,
      message: "Wishlist cleared successfully",
      totalItems: 0,
      wishlist,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};