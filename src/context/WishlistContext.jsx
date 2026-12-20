/**
 * WishlistContext — WovenHaat wishlist with backend sync when authenticated
 * and localStorage persistence when logged out.
 * API: { items, count, addItem, removeItem, remove, toggle, isWishlisted, clear }
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext.jsx";
import apiClient from "../services/apiClient.js";

const WishlistContext = createContext(null);
const STORAGE_KEY = "wovenhaat_wishlist";

const DEMO_SLUGS = new Set([
  "jaipuri-block-print-bedsheet",
  "kashmiri-pashmina-stole-natural",
  "hand-tufted-wool-rug-terracotta",
]);

function loadWishlist() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && !DEMO_SLUGS.has(item.slug));
  } catch {
    return [];
  }
}

function buildLocalItem(product) {
  return {
    slug: product.slug,
    id: product.id || product.slug,
    name: product.name,
    price: product.price,
    oldPrice: product.oldPrice || product.compareAtPrice || null,
    image: product.image || (product.images && product.images[0]) || null,
    variant: product.variant || null,
    itemNo:
      product.itemNo ||
      product.sku ||
      (product.id ? `962${String(product.id).padStart(4, "0")}` : null),
    stock: product.stock ?? 99,
    deliveryDays: product.deliveryDays || "4-7 working days",
    addedAt: new Date().toISOString(),
  };
}

function mapServerWishlistItems(rawItems) {
  if (!Array.isArray(rawItems)) return [];
  return rawItems.map((item) => ({
    _id: item._id,
    product: item.product,
    id: item.id || item.slug,
    slug: item.slug,
    name: item.name,
    price: item.price,
    oldPrice: item.oldPrice ?? null,
    image: item.image || null,
    variant: item.variant || null,
    itemNo: item.itemNo || null,
    stock: item.stock ?? 99,
    deliveryDays: item.deliveryDays || "4-7 working days",
    addedAt: item.addedAt || new Date().toISOString(),
  }));
}

export function WishlistProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const [items, setItems] = useState(() => (isAuthenticated ? [] : loadWishlist()));

  /* Persist guest wishlist in localStorage when logged out */
  useEffect(() => {
    if (!isAuthenticated) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch {
        /* storage unavailable */
      }
    }
  }, [items, isAuthenticated]);

  /* Sync with backend when authenticated */
  useEffect(() => {
    if (!isAuthenticated) {
      setItems(loadWishlist());
      return;
    }

    let cancelled = false;
    const syncAndFetch = async () => {
      const guestItems = loadWishlist();
      if (guestItems.length > 0) {
        await Promise.allSettled(
          guestItems.map((item) =>
            apiClient.post("/wishlist/add", { id: item.id, slug: item.slug })
          )
        );
        try {
          localStorage.removeItem(STORAGE_KEY);
        } catch {
          /* storage unavailable */
        }
      }

      try {
        const data = await apiClient.get("/wishlist");
        if (!cancelled && data?.wishlist?.items) {
          setItems(mapServerWishlistItems(data.wishlist.items));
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

  const addItem = useCallback(
    (product) => {
      setItems((prev) => {
        if (prev.find((i) => i.slug === product.slug)) return prev;
        return [...prev, buildLocalItem(product)];
      });

      if (isAuthenticated && (product?.slug || product?.id)) {
        apiClient
          .post("/wishlist/add", { id: product.id, slug: product.slug })
          .then((data) => {
            if (data?.wishlist?.items) {
              setItems(mapServerWishlistItems(data.wishlist.items));
            }
          })
          .catch(() => {
            /* ignore transient sync errors */
          });
      }
    },
    [isAuthenticated]
  );

  const removeItem = useCallback(
    (slug) => {
      setItems((prev) => prev.filter((i) => i.slug !== slug));

      if (isAuthenticated && slug) {
        apiClient
          .delete(`/wishlist/remove/${encodeURIComponent(slug)}`)
          .then((data) => {
            if (data?.wishlist?.items) {
              setItems(mapServerWishlistItems(data.wishlist.items));
            }
          })
          .catch(() => {
            /* ignore transient sync errors */
          });
      }
    },
    [isAuthenticated]
  );

  const remove = removeItem;

  const toggle = useCallback(
    (product) => {
      setItems((prev) => {
        const exists = prev.find((i) => i.slug === product.slug);
        if (exists) return prev.filter((i) => i.slug !== product.slug);
        return [...prev, buildLocalItem(product)];
      });

      if (isAuthenticated && (product?.slug || product?.id)) {
        apiClient
          .post("/wishlist/toggle", { id: product.id, slug: product.slug })
          .then((data) => {
            if (data?.wishlist?.items) {
              setItems(mapServerWishlistItems(data.wishlist.items));
            }
          })
          .catch(() => {
            /* ignore transient sync errors */
          });
      }
    },
    [isAuthenticated]
  );

  const isWishlisted = useCallback(
    (slug) => items.some((i) => i.slug === slug),
    [items]
  );

  const clear = useCallback(() => {
    setItems([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* storage unavailable */
    }
    if (isAuthenticated) {
      apiClient.delete("/wishlist/clear").catch(() => {
        /* ignore transient sync errors */
      });
    }
  }, [isAuthenticated]);

  const value = useMemo(
    () => ({
      items,
      count: items.length,
      addItem,
      removeItem,
      remove,
      toggle,
      isWishlisted,
      clear,
    }),
    [items, addItem, removeItem, remove, toggle, isWishlisted, clear]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  return (
    ctx ?? {
      items: [],
      count: 0,
      addItem: () => {},
      removeItem: () => {},
      remove: () => {},
      toggle: () => {},
      isWishlisted: () => false,
      clear: () => {},
    }
  );
}

export default WishlistContext;
