/**
 * OrdersContext — order history management for WovenHaat.
 *
 * Provides: { orders, loading, placeOrder, getOrder, cancelOrder, refreshOrders, updateStatus }
 * Connects to /api/orders when authenticated, with localStorage fallback for offline/guest mode.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import apiClient from "../services/apiClient.js";

const OrdersContext = createContext(null);
const STORAGE_KEY = "wovenhaat_orders";

function normalizeOrder(raw) {
  if (!raw) return null;
  return {
    ...raw,
    id: raw.orderId || raw.id || raw._id,
    _id: raw._id || raw.id,
    createdAt: raw.createdAt || raw.placedAt,
    placedAt: raw.placedAt || raw.createdAt,
  };
}

function loadLocalOrders() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeOrder).filter(Boolean) : [];
  } catch {
    return [];
  }
}

/** Generate a readable order ID like WH-2026-A3F9 */
function generateOrderId() {
  const year = new Date().getFullYear();
  const rand = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `WH-${year}-${rand}`;
}

export const ORDER_STATUS = {
  CONFIRMED: "confirmed",
  PROCESSING: "processing",
  SHIPPED: "shipped",
  OUT_FOR_DELIVERY: "out_for_delivery",
  DELIVERED: "delivered",
  CANCELLED: "cancelled",
  RETURNED: "returned"
};

export const STATUS_LABELS = {
  pending: "Pending",
  confirmed: "Order Confirmed",
  processing: "Processing",
  shipped: "Shipped",
  out_for_delivery: "Out for Delivery",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned"
};

export function OrdersProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [orders, setOrders] = useState(() => (isAuthenticated ? [] : loadLocalOrders()));
  const [adminOrders, setAdminOrders] = useState(null);
  const [loading, setLoading] = useState(false);
  const [adminLoading, setAdminLoading] = useState(false);
  const ordersRef = useRef(orders);
  ordersRef.current = orders;
  const adminOrdersRef = useRef(adminOrders);
  adminOrdersRef.current = adminOrders;

  const refreshOrders = useCallback(async () => {
    if (!isAuthenticated) {
      setOrders(loadLocalOrders());
      return;
    }
    setLoading(true);
    try {
      const data = await apiClient.get("/orders/my");
      if (Array.isArray(data?.orders)) {
        setOrders(data.orders.map(normalizeOrder).filter(Boolean));
      }
    } catch {
      /* keep current orders on transient failure */
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    refreshOrders();
  }, [refreshOrders]);

  const fetchAdminOrders = useCallback(async () => {
    if (!isAuthenticated || user?.role !== "admin") {
      setAdminOrders(null);
      return;
    }
    setAdminLoading(true);
    try {
      const data = await apiClient.get("/admin/orders");
      if (Array.isArray(data?.orders)) {
        setAdminOrders(data.orders.map(normalizeOrder).filter(Boolean));
      }
    } catch {
      /* retain existing list on transient failure */
    } finally {
      setAdminLoading(false);
    }
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    if (!isAuthenticated) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(orders));
      } catch {
        /* storage unavailable */
      }
    }
  }, [orders, isAuthenticated]);

  /**
   * placeOrder({ items, shippingAddress, paymentMethod, total, subtotal, shippingCost })
   * Returns the created normalized order object.
   */
  const placeOrder = useCallback(
    async ({ items, shippingAddress, paymentMethod, total, subtotal, shippingCost }) => {
      if (isAuthenticated) {
        const payload = {
          items: items.map((item) => ({
            product: item.product || undefined,
            id: item.id || undefined,
            slug: item.slug,
            qty: item.qty || 1,
            size: item.size || null,
            variant: item.variant || null,
          })),
          shippingAddress: {
            fullName: shippingAddress.fullName,
            phone: shippingAddress.phone,
            address1: shippingAddress.address1,
            address2: shippingAddress.address2 || "",
            city: shippingAddress.city,
            state: shippingAddress.state,
            pincode: shippingAddress.pincode,
          },
          paymentMethod,
        };

        const data = await apiClient.post("/orders", payload);
        const created = normalizeOrder(data?.order);
        if (created) {
          setOrders((prev) => [created, ...prev]);
        }
        return created;
      }

      const now = new Date().toISOString();
      const order = {
        id: generateOrderId(),
        items,
        shippingAddress,
        paymentMethod,
        total,
        subtotal,
        shippingCost,
        status: ORDER_STATUS.CONFIRMED,
        placedAt: now,
        createdAt: now,
        timeline: [
          { status: ORDER_STATUS.CONFIRMED, label: "Order Confirmed", time: now }
        ],
        trackingNumber: `TRACK${Date.now()}`,
        estimatedDelivery: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString()
      };
      setOrders((prev) => [order, ...prev]);
      return order;
    },
    [isAuthenticated]
  );

  const getOrder = useCallback(
    (id) => orders.find((o) => o.id === id || o._id === id) ?? null,
    [orders]
  );

  const cancelOrder = useCallback(
    async (id, reason) => {
      const target = ordersRef.current.find((o) => o.id === id || o._id === id);
      if (!target) return;

      if (isAuthenticated && target._id) {
        const data = await apiClient.patch(`/orders/${target._id}/cancel`, {
          reason: reason || "Cancelled by customer",
        });
        const updated = normalizeOrder(data?.order);
        if (updated) {
          setOrders((prev) =>
            prev.map((o) => (o._id === updated._id || o.id === updated.id ? updated : o))
          );
        }
        return;
      }

      setOrders((prev) =>
        prev.map((o) =>
          o.id === id && o.status === ORDER_STATUS.CONFIRMED
            ? {
                ...o,
                status: ORDER_STATUS.CANCELLED,
                timeline: [
                  ...(o.timeline || []),
                  {
                    status: ORDER_STATUS.CANCELLED,
                    label: "Order Cancelled",
                    time: new Date().toISOString()
                  }
                ]
              }
            : o
        )
      );
    },
    [isAuthenticated]
  );

  /**
   * Admin status change: updates status + appends a timestamped timeline entry,
   * and persists via PATCH /api/admin/orders/:id/status when signed in as admin.
   */
  const updateStatus = useCallback(
    async (id, status) => {
      if (!STATUS_LABELS[status]) return;
      const applyUpdate = (list) =>
        list.map((o) =>
          (o.id === id || o._id === id) && o.status !== status
            ? {
                ...o,
                status,
                timeline: [
                  ...(o.timeline || []),
                  { status, label: STATUS_LABELS[status], time: new Date().toISOString() },
                ],
              }
            : o
        );

      const target =
        (adminOrdersRef.current || []).find((o) => o.id === id || o._id === id) ||
        ordersRef.current.find((o) => o.id === id || o._id === id);

      setOrders((prev) => applyUpdate(prev));
      setAdminOrders((prev) => (Array.isArray(prev) ? applyUpdate(prev) : prev));

      if (isAuthenticated && user?.role === "admin") {
        try {
          const orderKey = target?._id || id;
          const data = await apiClient.patch(
            `/admin/orders/${encodeURIComponent(orderKey)}/status`,
            { status }
          );
          const updated = normalizeOrder(data?.order);
          if (updated) {
            const replaceOne = (list) =>
              list.map((o) => (o._id === updated._id || o.id === updated.id ? updated : o));
            setOrders((prev) => replaceOne(prev));
            setAdminOrders((prev) => (Array.isArray(prev) ? replaceOne(prev) : prev));
          }
        } catch {
          /* keep optimistic status if backend is unavailable */
        }
      }
    },
    [isAuthenticated, user?.role]
  );

  const value = useMemo(
    () => ({
      orders,
      adminOrders,
      loading,
      adminLoading,
      placeOrder,
      getOrder,
      cancelOrder,
      refreshOrders,
      fetchAdminOrders,
      updateStatus,
    }),
    [
      orders,
      adminOrders,
      loading,
      adminLoading,
      placeOrder,
      getOrder,
      cancelOrder,
      refreshOrders,
      fetchAdminOrders,
      updateStatus,
    ]
  );

  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>;
}

export function useOrders() {
  const ctx = useContext(OrdersContext);
  return (
    ctx ?? {
      orders: [],
      adminOrders: null,
      loading: false,
      adminLoading: false,
      placeOrder: async () => null,
      getOrder: () => null,
      cancelOrder: async () => {},
      refreshOrders: async () => {},
      fetchAdminOrders: async () => {},
      updateStatus: async () => {},
    }
  );
}

export default OrdersContext;
