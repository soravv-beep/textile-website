import Cart from "../models/Cart.js";
import Product from "../models/Product.js";

// GET USER CART
export const getCart = async (req, res) => {
  try {
    let cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      cart = await Cart.create({
        user: req.user._id,
        items: [],
      });
    }

    return res.status(200).json({
      success: true,
      totalItems: cart.items.reduce((total, item) => total + item.qty, 0),
      cart,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// ADD PRODUCT TO CART
export const addToCart = async (req, res) => {
  try {
    const { slug, qty = 1, size, variant } = req.body;

    if (!slug || !Number.isInteger(Number(qty)) || Number(qty) < 1) {
      return res.status(400).json({
        success: false,
        message: "Valid product slug and quantity are required",
      });
    }

    const product = await Product.findOne({
      slug: slug.toLowerCase().trim(),
      status: "active",
    });

    if (!product) {
      return res.status(404).json({
        success: false,
        message: "Product not found or unavailable",
      });
    }

    if (size && product.sizes?.length && !product.sizes.includes(size)) {
      return res.status(400).json({
        success: false,
        message: "Selected size is not available",
      });
    }

    let cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      cart = new Cart({
        user: req.user._id,
        items: [],
      });
    }

    const existingItem = cart.items.find(
      (item) => item.slug === product.slug &&
        item.size === (size || null) &&
        item.variant === (variant || null)
    );

    const requestedQty = Number(qty);
    const newQty = existingItem
      ? existingItem.qty + requestedQty
      : requestedQty;

    if (newQty > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock} items available in stock`,
      });
    }

    const sizePrice = size
      ? product.sizePrices?.[size]
      : null;

    const price = Number(sizePrice ?? product.price);

    if (!Number.isFinite(price) || price < 0) {
      return res.status(400).json({
        success: false,
        message: "Invalid product price",
      });
    }

    const image =
      product.image ||
      product.images?.[0]?.url ||
      "";

    if (existingItem) {
      existingItem.qty = newQty;
      existingItem.price = price;
      existingItem.stock = product.stock;
    } else {
      cart.items.push({
        product: product._id,
        slug: product.slug,
        name: product.name,
        price,
        qty: requestedQty,
        size: size || null,
        image,
        variant: variant || null,
        stock: product.stock,
      });
    }

    await cart.save();

    return res.status(200).json({
      success: true,
      message: "Product added to cart",
      cart,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// UPDATE CART ITEM QUANTITY
export const updateCartItem = async (req, res) => {
  try {
    const { itemId } = req.params;
    const { qty } = req.body;

    if (!Number.isInteger(Number(qty)) || Number(qty) < 1) {
      return res.status(400).json({
        success: false,
        message: "Quantity must be at least 1",
      });
    }

    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found",
      });
    }

    const item = cart.items.id(itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    const product = await Product.findById(item.product);

    if (!product || product.status !== "active") {
      return res.status(404).json({
        success: false,
        message: "Product is no longer available",
      });
    }

    if (Number(qty) > product.stock) {
      return res.status(400).json({
        success: false,
        message: `Only ${product.stock} items available in stock`,
      });
    }

    item.qty = Number(qty);
    item.stock = product.stock;

    await cart.save();

    return res.status(200).json({
      success: true,
      message: "Cart quantity updated",
      cart,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// REMOVE PRODUCT FROM CART
export const removeCartItem = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      return res.status(404).json({
        success: false,
        message: "Cart not found",
      });
    }

    const item = cart.items.id(req.params.itemId);

    if (!item) {
      return res.status(404).json({
        success: false,
        message: "Cart item not found",
      });
    }

    item.deleteOne();
    await cart.save();

    return res.status(200).json({
      success: true,
      message: "Product removed from cart",
      cart,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// CLEAR CART
export const clearCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });

    if (!cart) {
      return res.status(200).json({
        success: true,
        message: "Cart is already empty",
      });
    }

    cart.items = [];
    await cart.save();

    return res.status(200).json({
      success: true,
      message: "Cart cleared successfully",
      cart,
    });
  } catch (error) {
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
