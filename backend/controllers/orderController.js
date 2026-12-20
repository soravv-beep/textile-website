import mongoose from "mongoose";
import Order from "../models/Order.js";
import Product from "../models/Product.js";

const SHIPPING_THRESHOLD = 999;
const SHIPPING_COST = 99;

const STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Order Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Order Cancelled",
  returned: "Returned",
};

const generateOrderId = () => {
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `WH-${year}-${random}`;
};

const getImage = (product) => {
  const firstImage = product.images?.[0];

  return (
    product.image ||
    (typeof firstImage === "string" ? firstImage : firstImage?.url) ||
    ""
  );
};

const rollbackStock = async (reservedItems) => {
  for (const item of reservedItems) {
    await Product.updateOne(
      { _id: item.product },
      { $inc: { stock: item.qty } }
    );
  }
};

// POST /api/orders
export const placeOrder = async (req, res) => {
  const reservedItems = [];

  try {
    const { items, shippingAddress, paymentMethod } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Order must contain at least one product",
      });
    }

    const requiredAddressFields = [
      "fullName",
      "phone",
      "address1",
      "city",
      "state",
      "pincode",
    ];

    if (
      !shippingAddress ||
      requiredAddressFields.some(
        (field) => !String(shippingAddress[field] || "").trim()
      )
    ) {
      return res.status(400).json({
        success: false,
        message: "Complete shipping address is required",
      });
    }

    const allowedMethods = [
      "cod",
      "card",
      "upi",
      "netbanking",
      "wallet",
    ];

    const method = String(paymentMethod || "").toLowerCase();

    if (!allowedMethods.includes(method)) {
      return res.status(400).json({
        success: false,
        message: "Invalid payment method",
      });
    }

    const orderItems = [];
    let subtotal = 0;

    // Validate products and calculate prices from database
    for (const item of items) {
      const identifier = item.product || item.id || item.slug;

      if (!identifier) {
        return res.status(400).json({
          success: false,
          message: "Product identifier is required",
        });
      }

      const conditions = [];

      if (mongoose.Types.ObjectId.isValid(String(identifier))) {
        conditions.push({ _id: identifier });
      }

      conditions.push({ slug: String(identifier) });

      if (/^\d+$/.test(String(identifier))) {
        conditions.push({ catalogId: Number(identifier) });
      }

      const product = await Product.findOne({
        $or: conditions,
        status: "active",
      });

      if (!product) {
        return res.status(404).json({
          success: false,
          message: `Product not found: ${identifier}`,
        });
      }

      const qty = Number(item.qty);

      if (!Number.isInteger(qty) || qty < 1) {
        return res.status(400).json({
          success: false,
          message: "Invalid product quantity",
        });
      }

      let price = product.price;

      if (item.size && product.sizePrices) {
        const sizePrice = product.sizePrices.get
          ? product.sizePrices.get(item.size)
          : product.sizePrices[item.size];

        if (sizePrice !== undefined && sizePrice !== null) {
          price = Number(sizePrice);
        }
      }

      if (!Number.isFinite(price) || price < 0) {
        return res.status(400).json({
          success: false,
          message: "Invalid product price",
        });
      }

      if (product.stock < qty) {
        return res.status(400).json({
          success: false,
          message: `${product.name} has insufficient stock`,
        });
      }

      orderItems.push({
        product: product._id,
        slug: product.slug,
        name: product.name,
        price,
        qty,
        image: getImage(product),
        size: item.size || null,
        variant: item.variant || null,
      });

      subtotal += price * qty;
    }

    const shippingCost =
      subtotal >= SHIPPING_THRESHOLD ? 0 : SHIPPING_COST;

    const total = subtotal + shippingCost;

    // Reserve stock; restore earlier reservations if any update fails.
    for (const item of orderItems) {
      const result = await Product.updateOne(
        {
          _id: item.product,
          status: "active",
          stock: { $gte: item.qty },
        },
        {
          $inc: { stock: -item.qty },
        }
      );

      if (result.modifiedCount !== 1) {
        await rollbackStock(reservedItems);

        return res.status(400).json({
          success: false,
          message: `${item.name} is no longer available in the requested quantity`,
        });
      }

      reservedItems.push({
        product: item.product,
        qty: item.qty,
      });
    }

    const now = new Date();

    const order = await Order.create({
      orderId: generateOrderId(),
      user: req.user._id,
      items: orderItems,
      shippingAddress,
      paymentMethod: method,
      paymentStatus: "pending",
      subtotal,
      shippingCost,
      total,
      status: "confirmed",
      placedAt: now,
      trackingNumber: `TRACK${Date.now()}`,
      estimatedDelivery: new Date(
        now.getTime() + 5 * 24 * 60 * 60 * 1000
      ),
      timeline: [
        {
          status: "confirmed",
          label: "Order Confirmed",
          time: now,
        },
      ],
    });

    res.status(201).json({
      success: true,
      message: "Order placed successfully",
      order,
    });
  } catch (error) {
    if (reservedItems.length > 0) {
      try {
        await rollbackStock(reservedItems);
      } catch (rollbackError) {
        console.error("Stock rollback failed:", rollbackError.message);
      }
    }

    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET /api/orders/my
export const getMyOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .populate("items.product", "name slug image images")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      totalOrders: orders.length,
      orders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET /api/orders/:id
export const getSingleOrder = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    }).populate("items.product", "name slug image images");

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.status(200).json({
      success: true,
      order,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// PATCH /api/orders/:id/cancel
export const cancelOrder = async (req, res) => {
  try {
    const order = await Order.findOne({
      _id: req.params.id,
      user: req.user._id,
    });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.status !== "confirmed") {
      return res.status(400).json({
        success: false,
        message: "Only confirmed orders can be cancelled",
      });
    }

    const now = new Date();

    for (const item of order.items) {
      await Product.updateOne(
        { _id: item.product },
        { $inc: { stock: item.qty } }
      );
    }

    order.status = "cancelled";
    order.cancellationReason =
      req.body.reason || "Cancelled by customer";

    order.timeline.push({
      status: "cancelled",
      label: STATUS_LABELS.cancelled,
      time: now,
    });

    await order.save();

    res.status(200).json({
      success: true,
      message: "Order cancelled successfully",
      order,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// GET /api/orders/admin/all
export const getAllOrders = async (req, res) => {
  try {
    const orders = await Order.find()
      .populate("user", "name email")
      .populate("items.product", "name slug image")
      .sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      totalOrders: orders.length,
      orders,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};

// PATCH /api/orders/admin/:id/status
export const updateOrderStatus = async (req, res) => {
  try {
    const { status } = req.body;

    if (!Object.hasOwn(STATUS_LABELS, status)) {
      return res.status(400).json({
        success: false,
        message: "Invalid order status",
      });
    }

    const idOrOrderId = req.params.id;
    const order = mongoose.isValidObjectId(idOrOrderId)
      ? await Order.findById(idOrOrderId)
      : await Order.findOne({ orderId: idOrOrderId });

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    if (order.status === "cancelled" || order.status === "returned") {
      return res.status(400).json({
        success: false,
        message: "This order can no longer be updated",
      });
    }

    if (order.status === "delivered" && status !== "returned") {
      return res.status(400).json({
        success: false,
        message: "Delivered order cannot move to this status",
      });
    }

    if (status === "cancelled" && order.status !== "cancelled") {
      for (const item of order.items) {
        if (item.product) {
          await Product.updateOne(
            { _id: item.product },
            { $inc: { stock: item.qty } }
          );
        }
      }
      order.cancellationReason =
        req.body.reason || "Cancelled by admin";
    }

    const now = new Date();

    order.status = status;
    order.timeline.push({
      status,
      label: STATUS_LABELS[status],
      time: now,
    });

    await order.save();

    res.status(200).json({
      success: true,
      message: "Order status updated successfully",
      order,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: error.message,
    });
  }
};
