import Product from "../models/Product.js";
import Category from "../models/Category.js";
import Collection from "../models/Collection.js";
import JournalPost from "../models/JournalPost.js";
import Order from "../models/Order.js";
import BulkEnquiry from "../models/BulkEnquiry.js";
import ContactEnquiry from "../models/ContactEnquiry.js";
import User from "../models/User.js";

const LOW_STOCK_THRESHOLD = 3;

const toIsoDay = (date) => {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatProductSummary = (product) => {
  if (!product) return null;
  const rawImages = Array.isArray(product.images) ? product.images : [];
  const normalizedImages = rawImages
    .map((img) =>
      typeof img === "string"
        ? { url: img, alt: product.name || "" }
        : img && img.url
          ? { url: String(img.url), alt: String(img.alt || product.name || "") }
          : null
    )
    .filter(Boolean);

  if (normalizedImages.length === 0 && product.image) {
    normalizedImages.push({ url: String(product.image), alt: product.name || "" });
  }

  const categoryName =
    typeof product.category === "object" && product.category !== null
      ? product.category.name || ""
      : product.category || "";

  const stock = Number(product.stock) || 0;

  return {
    id: product._id,
    _id: product._id,
    catalogId: product.catalogId ?? null,
    name: product.name || "Untitled Product",
    slug: product.slug || String(product._id || ""),
    category: categoryName,
    price: Number(product.price) || 0,
    oldPrice: product.oldPrice ?? product.compareAtPrice ?? null,
    compareAtPrice: product.compareAtPrice ?? product.oldPrice ?? null,
    images: normalizedImages,
    image: normalizedImages[0]?.url || "",
    inStock: stock > 0,
    stock,
    status: product.status === "draft" ? "draft" : "published",
    createdAt: product.createdAt || null,
    updatedAt: product.updatedAt || null,
  };
};

// Get Admin Dashboard Data
export const getDashboardData = async (req, res) => {
  try {
    const [
      totalProducts,
      activeProducts,
      draftProducts,
      lowStockCount,
      totalCategories,
      totalCollections,
      activeCollections,
      totalJournalPosts,
      publishedPosts,
      featuredPosts,
      totalUsers,
      allOrders,
      totalBulkEnquiries,
      newBulkEnquiries,
      totalContactEnquiries,
      newContactEnquiries,
      lowStockData,
      recentProductsData,
      recentPosts,
      recentEnquiriesRaw,
    ] = await Promise.all([
      Product.countDocuments(),
      Product.countDocuments({ status: "active" }),
      Product.countDocuments({ status: "draft" }),
      Product.countDocuments({ stock: { $lte: LOW_STOCK_THRESHOLD } }),
      Category.countDocuments(),
      Collection.countDocuments(),
      Collection.countDocuments({ status: "active" }),
      JournalPost.countDocuments(),
      JournalPost.countDocuments({ status: { $ne: "draft" } }),
      JournalPost.countDocuments({ featured: true }),
      User.countDocuments(),
      Order.find()
        .populate("user", "name email")
        .sort({ createdAt: -1 })
        .lean(),
      BulkEnquiry.countDocuments(),
      BulkEnquiry.countDocuments({ status: "new" }),
      ContactEnquiry.countDocuments(),
      ContactEnquiry.countDocuments({ status: "new" }),
      Product.find({ stock: { $lte: LOW_STOCK_THRESHOLD } })
        .populate("category", "name slug")
        .sort({ stock: 1 })
        .limit(8)
        .lean(),
      Product.find()
        .populate("category", "name slug")
        .sort({ updatedAt: -1, createdAt: -1 })
        .limit(5)
        .lean(),
      JournalPost.find().sort({ updatedAt: -1, createdAt: -1 }).limit(5).lean(),
      BulkEnquiry.find().sort({ createdAt: -1 }).limit(5).lean(),
    ]);

    const safeOrders = Array.isArray(allOrders) ? allOrders : [];
    const activeOrdersList = safeOrders.filter((o) => o && o.status !== "cancelled");
    const totalRevenue = activeOrdersList.reduce(
      (sum, o) => sum + (Number(o.total) || 0),
      0
    );

    const statusCounts = safeOrders.reduce((acc, o) => {
      const key = o?.status || "confirmed";
      acc[key] = (acc[key] || 0) + 1;
      return acc;
    }, {});

    // 7-day order & revenue series
    const today = new Date();
    const dayMap = new Map();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = toIsoDay(d);
      dayMap.set(key, {
        day: key,
        label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
        count: 0,
        total: 0,
      });
    }
    activeOrdersList.forEach((order) => {
      const key = toIsoDay(order.placedAt || order.createdAt || Date.now());
      const bucket = dayMap.get(key);
      if (bucket) {
        bucket.count += 1;
        bucket.total += Number(order.total) || 0;
      }
    });

    const recentOrders = safeOrders.slice(0, 5).map((o) => ({
      id: o.orderId || o._id,
      _id: o._id,
      orderId: o.orderId || String(o._id || ""),
      customerName: o.shippingAddress?.fullName || o.user?.name || "Customer",
      customerEmail: o.user?.email || "",
      total: Number(o.total) || 0,
      status: o.status || "confirmed",
      paymentMethod: o.paymentMethod || "",
      itemCount: Array.isArray(o.items) ? o.items.length : 0,
      placedAt: o.placedAt || o.createdAt || null,
      createdAt: o.createdAt || o.placedAt || null,
    }));

    const recentEnquiries = (Array.isArray(recentEnquiriesRaw) ? recentEnquiriesRaw : []).map(
      (e) => ({
        reference: e.reference || String(e._id || ""),
        _id: e._id,
        status: e.status || "new",
        notes: e.adminNotes || "",
        savedAt: e.createdAt || null,
        updatedAt: e.updatedAt || null,
        payload: e,
      })
    );

    return res.status(200).json({
      success: true,
      stats: {
        totalProducts: Number(totalProducts) || 0,
        activeProducts: Number(activeProducts) || 0,
        draftProducts: Number(draftProducts) || 0,
        lowStockCount: Number(lowStockCount) || 0,
        totalCategories: Number(totalCategories) || 0,
        totalCollections: Number(totalCollections) || 0,
        activeCollections: Number(activeCollections) || 0,
        totalJournalPosts: Number(totalJournalPosts) || 0,
        publishedPosts: Number(publishedPosts) || 0,
        featuredPosts: Number(featuredPosts) || 0,
        totalUsers: Number(totalUsers) || 0,
        totalOrders: safeOrders.length,
        activeOrders: activeOrdersList.length,
        totalRevenue,
        ordersByStatus: statusCounts,
        totalBulkEnquiries: Number(totalBulkEnquiries) || 0,
        newBulkEnquiries: Number(newBulkEnquiries) || 0,
        totalContactEnquiries: Number(totalContactEnquiries) || 0,
        newContactEnquiries: Number(newContactEnquiries) || 0,
        totalEnquiries: (Number(totalBulkEnquiries) || 0) + (Number(totalContactEnquiries) || 0),
        newEnquiries: (Number(newBulkEnquiries) || 0) + (Number(newContactEnquiries) || 0),
      },
      lowStockProducts: (Array.isArray(lowStockData) ? lowStockData : [])
        .map(formatProductSummary)
        .filter(Boolean),
      recentOrders,
      recentProducts: (Array.isArray(recentProductsData) ? recentProductsData : [])
        .map(formatProductSummary)
        .filter(Boolean),
      recentPosts: Array.isArray(recentPosts) ? recentPosts : [],
      recentEnquiries,
      ordersSeries: Array.from(dayMap.values()),
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard data.",
      error: error.message,
    });
  }
};
