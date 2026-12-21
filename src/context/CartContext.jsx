/**
 * CartContext — WovenHaat cart with backend sync for authenticated users and
 * localStorage persistence for logged-out guests.
 * API: { items, count, addItem, removeItem, remove, updateQty, clear }
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import apiClient from "../services/apiClient.js";

const CartContext = createContext(null);
const STORAGE_KEY = "wovenhaat_cart";

const DEMO_SLUGS = new Set([
  "kutchi-embroidered-table-runner",
  "bhujodi-wool-throw-indigo",
  "handwoven-jute-placemats-set4",
]);

/** Identity of one cart line — slug + size, whitespace-free so pages can use it in an id. */
export const lineKey = (item) =>
  `${item.slug}-${(item.size ?? "default").replace(/\s+/g, "-")}`;

const sameSize = (a, b) => (a ?? null) === (b ?? null);

function loadCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const cleaned = parsed.filter((item) => item && !DEMO_SLUGS.has(item.slug));
    if (cleaned.length !== parsed.length) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

function saveGuestCart(next) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* storage unavailable */
  }
}

function mapServerCartItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.map((item) => ({
    _id: item._id,
    product: item.product,
    slug: item.slug,
    name: item.name,
    price: item.price,
    qty: item.qty,
    size: item.size || undefined,
    image: item.image || null,
    variant: item.variant || null,
    stock: item.stock ?? 99,
  }));
}

export function CartProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState(() => (isAuthenticated ? [] : loadCart()));
  const itemsRef = useRef(items);
  itemsRef.current = items;

  /* Sync with backend when authenticated; restore guest localStorage when logged out */
  useEffect(() => {
    if (!isAuthenticated) {
      setItems(loadCart());
      return;
    }

    let cancelled = false;
    const syncAndFetch = async () => {
      const guestItems = loadCart();
      if (guestItems.length > 0) {
        await Promise.allSettled(
          guestItems.map((item) =>
            apiClient.post("/cart/add", {
              slug: item.slug,
              qty: item.qty || 1,
              size: item.size ?? null,
              variant: item.variant ?? null,
            })
          )
        );
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* storage unavailable */
        }
      }

      try {
        const data = await apiClient.get("/cart");
        if (!cancelled && data?.cart?.items) {
          setItems(mapServerCartItems(data.cart.items));
        }
      } catch {
        /* keep current state on transient network failure */
      }
    };

    syncAndFetch();
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated]);

  const persistGuest = useCallback(
    (next) => {
      if (!isAuthenticated) {
        saveGuestCart(next);
      }
      return next;
    },
    [isAuthenticated]
  );

  const addItem = useCallback(
    (product, qty = 1, size) => {
      const matches = (i) => i.slug === product.slug && sameSize(i.size, size);
      setItems((prev) => {
        const found = prev.some(matches);
        const next = found
          ? prev.map((i) => (matches(i) ? { ...i, qty: i.qty + qty } : i))
          : [
              ...prev,
              {
                slug: product.slug,
                name: product.name,
                price: product.price,
                qty,
                size,
                image: product.image || null,
                variant: product.variant || null,
                stock: product.stock || 99,
              },
            ];
        return persistGuest(next);
      });

      if (isAuthenticated && product?.slug) {
        apiClient
          .post("/cart/add", {
            slug: product.slug,
            qty,
            size: size ?? null,
            variant: product.variant ?? null,
          })
          .then((data) => {
            if (data?.cart?.items) {
              setItems(mapServerCartItems(data.cart.items));
            }
          })
          .catch(() => {
            /* ignore transient sync errors */
          });
      }
    },
    [isAuthenticated, persistGuest]
  );

  const removeItem = useCallback(
    (slug, size) => {
      const targets = itemsRef.current.filter(
        (i) => i.slug === slug && (size === undefined || sameSize(i.size, size))
      );

      setItems((prev) =>
        persistGuest(
          prev.filter(
            (i) => !(i.slug === slug && (size === undefined || sameSize(i.size, size)))
          )
        )
      );

      if (isAuthenticated) {
        const serverTargets = targets.filter((t) => t._id);
        if (serverTargets.length > 0) {
          Promise.allSettled(
            serverTargets.map((t) => apiClient.delete(`/cart/remove/${t._id}`))
          ).then((results) => {
            const lastOk = [...results]
              .reverse()
              .find((r) => r.status === "fulfilled" && r.value?.cart?.items);
            if (lastOk) {
              setItems(mapServerCartItems(lastOk.value.cart.items));
            }
          });
        }
      }
    },
    [isAuthenticated, persistGuest]
  );

  const remove = removeItem;

  const updateQty = useCallback(
    (slug, qty, size) => {
      if (qty < 1) return;
      const target = itemsRef.current.find(
        (i) => i.slug === slug && (size === undefined || sameSize(i.size, size))
      );

      setItems((prev) =>
        persistGuest(
          prev.map((i) =>
            i.slug === slug && (size === undefined || sameSize(i.size, size))
              ? { ...i, qty }
              : i
          )
        )
      );

      if (isAuthenticated && target?._id) {
        apiClient
          .put(`/cart/update/${target._id}`, { qty })
          .then((data) => {
            if (data?.cart?.items) {
              setItems(mapServerCartItems(data.cart.items));
            }
          })
          .catch(() => {
            /* ignore transient sync errors */
          });
      }
    },
    [isAuthenticated, persistGuest]
  );

  const clear = useCallback(() => {
    setItems([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
    if (isAuthenticated) {
      apiClient.delete("/cart/clear").catch(() => {
        /* ignore transient sync errors */
      });
    }
  }, [isAuthenticated]);

  const value = useMemo(() => {
    const count = items.reduce((n, i) => n + i.qty, 0);
    return { items, count, addItem, removeItem, remove, updateQty, clear };
  }, [items, addItem, removeItem, remove, updateQty, clear]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  return (
    ctx ?? {
      items: [],
      count: 0,
      addItem: () => {},
      removeItem: () => {},
      remove: () => {},
      updateQty: () => {},
      clear: () => {},
    }
  );
}

export default CartContext;
