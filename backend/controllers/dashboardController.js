import Product from "../models/Product.js";
import Collection from "../models/Collection.js";
import JournalPost from "../models/JournalPost.js";

// Get Admin Dashboard Data
export const getDashboardData = async (req, res) => {
  try {
    const [
      totalProducts,
      totalCollections,
      totalJournalPosts,
      featuredPosts,
      recentProductsData,
      recentPosts,
    ] = await Promise.all([
      Product.countDocuments(),
      Collection.countDocuments(),
      JournalPost.countDocuments(),
      JournalPost.countDocuments({ featured: true }),

      Product.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),

      JournalPost.find()
        .sort({ createdAt: -1 })
        .limit(5)
        .lean(),
    ]);

    // Format Recent Products for Admin Dashboard
    const recentProducts = recentProductsData.map((product) => ({
      id: product._id,
      name: product.name,
      slug: product.slug,
      price: product.price,
      compareAtPrice: product.compareAtPrice || product.oldPrice || null,
      images:
        product.images?.length > 0
          ? product.images.map((img) =>
              typeof img === "string" ? img : img.url
            )
          : product.image
            ? [product.image]
            : [],
      inStock: product.stock > 0,
      stock: product.stock,
      status: product.status,
    }));

    return res.status(200).json({
      success: true,

      stats: {
        totalProducts,
        totalCollections,
        totalJournalPosts,
        featuredPosts,
      },

      recentProducts,
      recentPosts,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: "Failed to fetch dashboard data.",
      error: error.message,
    });
  }
};