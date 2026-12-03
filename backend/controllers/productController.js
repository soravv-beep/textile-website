
import Product from "../models/Product.js";
import Category from "../models/Category.js";

// Get all products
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

    // Category slug se category ID find karo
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

    // Featured products filter
    if (featured === "true") {
      filter.featured = true;
    }

    // Search products by name or description
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: "i" } },
        { description: { $regex: search, $options: "i" } },
      ];
    }

    // Pagination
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
    const {
      name,
      slug,
      description,
      shortDescription,
      price,
      compareAtPrice,
      category,
      collection,
      images,
      stock,
      sku,
      material,
      colors,
      sizes,
      featured,
      status,
    } = req.body;

    if (!name || !description || price === undefined) {
      return res.status(400).json({
        success: false,
        message: "Name, description and price are required",
      });
    }

    const product = await Product.create({
      name,
      slug,
      description,
      shortDescription,
      price,
      compareAtPrice,
      category,
      collection,
      images,
      stock,
      sku,
      material,
      colors,
      sizes,
      featured,
      status,
    });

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
    const product = await Product.findByIdAndUpdate(
      req.params.id,
      req.body,
      {
        new: true,
        runValidators: true,
      }
    );

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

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
    const product = await Product.findByIdAndDelete(req.params.id);

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found",
      });
    }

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
