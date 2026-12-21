/**
 * ShopProvider — live catalogue (products, categories, collections) + shop-side state:
 * wishlist, compare list, recently viewed, toast messages and size-aware add-to-cart.
 *
 * Fetches /api/products, /api/categories, and /api/collections on mount with
 * adminStore / src/data/catalog.js as graceful fallback, layering any persistent
 * adminStore overrides so both backend API data and admin storefront sync work together.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { ShopContext } from "./shopContext.js";
import { useCart } from "./CartContext.jsx";
import { useWishlist } from "./WishlistContext.jsx";
import {
  products as fallbackProducts,
  categories as fallbackCategories,
  collections as fallbackCollections,
  colorSwatches,
} from "../data/catalog.js";
import apiClient from "../services/apiClient.js";
import { ADMIN_KEYS, isBackendSynced } from "../services/adminStore.js";
import { getUnitPrice, toCardProps } from "../utils/shop.js";
import { useStorefrontData } from "../hooks/useAdminData.js";
import Toast from "../components/shop/Toast.jsx";
import CompareBar from "../components/shop/CompareBar.jsx";

const fallbackBySlug = new Map(fallbackProducts.map((product) => [product.slug, product]));
const fallbackCatBySlug = new Map(fallbackCategories.map((cat) => [cat.slug, cat]));
const fallbackColBySlug = new Map(fallbackCollections.map((col) => [col.slug, col]));

const MAX_QTY = 99;
const MAX_COMPARE = 3;

function normalizeProduct(raw) {
  if (!raw) return null;
  const fallback = raw.slug ? fallbackBySlug.get(raw.slug) : null;
  const firstImg = raw.images?.[0];
  const secondImg = raw.images?.[1];
  const image =
    raw.image ||
    (typeof firstImg === "string" ? firstImg : firstImg?.url) ||
    fallback?.image ||
    "";
  const altImage =
    raw.altImage ||
    (typeof secondImg === "string" ? secondImg : secondImg?.url) ||
    image ||
    fallback?.altImage ||
    "";

  const categoryName =
    typeof raw.category === "object" && raw.category !== null
      ? raw.category.name
      : raw.category || fallback?.category || "";
  const categorySlug =
    typeof raw.category === "object" && raw.category !== null
      ? raw.category.slug
      : fallback?.categorySlug || "";
  const collectionName =
    typeof raw.collection === "object" && raw.collection !== null
      ? raw.collection.name
      : raw.collection || fallback?.collection || "";

  const sizes =
    Array.isArray(raw.sizes) && raw.sizes.length
      ? raw.sizes
      : fallback?.sizes || ["Standard"];
  const sizePrices =
    raw.sizePrices && typeof raw.sizePrices === "object" && Object.keys(raw.sizePrices).length
      ? raw.sizePrices
      : fallback?.sizePrices;

  const hasFabric = raw.fabric && Object.values(raw.fabric).some(Boolean);
  const color = raw.color || fallback?.color || "";

  return {
    ...fallback,
    ...raw,
    id: raw.catalogId ?? raw.id ?? raw._id,
    _id: raw._id || fallback?._id,
    catalogId: raw.catalogId ?? fallback?.id,
    slug: raw.slug,
    name: raw.name,
    category: categoryName,
    categorySlug,
    collection: collectionName,
    image,
    altImage,
    oldPrice: raw.oldPrice ?? raw.compareAtPrice ?? fallback?.oldPrice ?? null,
    rating: raw.rating ?? fallback?.rating ?? 0,
    reviews: raw.reviews ?? fallback?.reviews ?? 0,
    badge: raw.badge ?? fallback?.badge ?? "",
    material: raw.material || fallback?.material || "",
    color,
    dmc: raw.dmc || colorSwatches[color]?.dmc || fallback?.dmc || "—",
    sizes,
    sizePrices,
    sizeClass: raw.sizeClass || fallback?.sizeClass || "",
    productType: raw.productType || fallback?.productType || "",
    style: raw.style || fallback?.style || "",
    fabric: hasFabric ? raw.fabric : fallback?.fabric || {},
    stock: raw.stock ?? fallback?.stock ?? 10,
  };
}

function normalizeCategory(raw) {
  if (!raw) return null;
  const fallback = raw.slug ? fallbackCatBySlug.get(raw.slug) : null;
  return {
    ...fallback,
    ...raw,
    id: raw._id || raw.slug,
    image: raw.image || fallback?.image || "",
    description: raw.description || fallback?.description || "",
  };
}

function normalizeCollection(raw) {
  if (!raw) return null;
  const fallback = raw.slug ? fallbackColBySlug.get(raw.slug) : null;
  return {
    ...fallback,
    ...raw,
    id: raw._id || raw.slug,
    image: raw.image || fallback?.image || "",
    description: raw.description || fallback?.description || "",
    match: Array.isArray(raw.match) && raw.match.length ? raw.match : fallback?.match || [],
  };
}

/** Catalogue product → the shape WishlistContext stores. */
const toWishlistItem = (product) => ({
  slug: product.slug,
  id: product.id,
  name: product.name,
  price: getUnitPrice(product, product.sizes?.[0]) ?? product.price ?? 0,
  oldPrice: product.oldPrice ?? null,
  image: product.image || (product.images && product.images[0]) || null,
  stock: product.stock ?? 99
});

const readStorage = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const writeStorage = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage unavailable (private mode) — state still works in memory */
  }
};

const filterValidIds = (ids, byIdMap, limit = Infinity) => {
  if (!Array.isArray(ids)) return [];
  const seen = new Set();
  return ids
    .filter((id) => {
      if ((typeof id !== "number" && typeof id !== "string") || !byIdMap.has(id) || seen.has(id)) {
        return false;
      }
      seen.add(id);
      return true;
    })
    .slice(0, limit);
};

async function fetchAllProducts() {
  const firstPage = await apiClient.get("/products?limit=50&page=1");
  const all = Array.isArray(firstPage?.products) ? [...firstPage.products] : [];
  const totalPages = Number(firstPage?.pages || 1);

  if (totalPages > 1) {
    const rest = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, i) =>
        apiClient.get(`/products?limit=50&page=${i + 2}`)
      )
    );
    rest.forEach((pageData) => {
      if (Array.isArray(pageData?.products)) {
        all.push(...pageData.products);
      }
    });
  }

  return all;
}

export function ShopProvider({ children }) {
  const { addItem, items } = useCart();
  const {
    products: adminProducts,
    categories: adminCategories,
    collections: adminCollections,
  } = useStorefrontData();
  // The wishlist lives in WishlistContext (the navbar badge, /wishlist and the
  // account page all read that one), so cards only derive the saved ids here.
  const {
    items: wishlistItems,
    addItem: addWishlistItem,
    remove: removeWishlistItem,
    toggle: toggleWishlistItem
  } = useWishlist();

  const [apiProducts, setApiProducts] = useState(null);
  const [apiCategories, setApiCategories] = useState(null);
  const [apiCollections, setApiCollections] = useState(null);
  const [catalogLoading, setCatalogLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    Promise.allSettled([
      fetchAllProducts(),
      apiClient.get("/categories"),
      apiClient.get("/collections"),
    ])
      .then(([prodRes, catRes, colRes]) => {
        if (cancelled) return;

        if (prodRes.status === "fulfilled" && Array.isArray(prodRes.value) && prodRes.value.length > 0) {
          const normalized = prodRes.value.map(normalizeProduct).filter(Boolean);
          if (normalized.length > 0) setApiProducts(normalized);
        }

        if (catRes.status === "fulfilled" && Array.isArray(catRes.value?.categories) && catRes.value.categories.length > 0) {
          const normalizedCats = catRes.value.categories.map(normalizeCategory).filter(Boolean);
          if (normalizedCats.length > 0) setApiCategories(normalizedCats);
        }

        if (colRes.status === "fulfilled" && Array.isArray(colRes.value?.collections) && colRes.value.collections.length > 0) {
          const normalizedCols = colRes.value.collections.map(normalizeCollection).filter(Boolean);
          if (normalizedCols.length > 0) setApiCollections(normalizedCols);
        }
      })
      .finally(() => {
        if (!cancelled) setCatalogLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const products = useMemo(() => {
    if (!apiProducts || isBackendSynced("products")) return adminProducts;
    const rawAdmin = readStorage(ADMIN_KEYS.products, null);
    const hasAdminEdits =
      rawAdmin &&
      (Object.keys(rawAdmin.overrides || {}).length > 0 ||
        (rawAdmin.additions || []).length > 0 ||
        (rawAdmin.deleted || []).length > 0);
    if (!hasAdminEdits) return apiProducts;

    const deletedSet = new Set((rawAdmin.deleted || []).map(String));
    const adminById = new Map(adminProducts.map((p) => [String(p.id), p]));
    const draftOverrideIds = new Set(
      Object.entries(rawAdmin.overrides || {})
        .filter(([, v]) => v?.status === "draft")
        .map(([k]) => k)
    );

    const merged = apiProducts
      .filter((p) => !deletedSet.has(String(p.id)) && !draftOverrideIds.has(String(p.id)))
      .map((p) => {
        const key = String(p.id);
        return rawAdmin.overrides?.[key] && adminById.has(key)
          ? { ...p, ...adminById.get(key) }
          : p;
      });

    const seenIds = new Set(merged.map((p) => String(p.id)));
    const seenSlugs = new Set(merged.map((p) => p.slug));
    adminProducts.forEach((p) => {
      if (!seenIds.has(String(p.id)) && !seenSlugs.has(p.slug)) {
        merged.push(p);
      }
    });
    return merged;
  }, [apiProducts, adminProducts]);

  const categories = useMemo(() => {
    if (!apiCategories) return adminCategories;
    const rawAdminCols = readStorage(ADMIN_KEYS.collections, null);
    const hasEdits =
      rawAdminCols &&
      (Object.keys(rawAdminCols.overrides || {}).length > 0 ||
        (rawAdminCols.additions || []).length > 0 ||
        (rawAdminCols.deleted || []).length > 0);
    return hasEdits ? adminCategories : apiCategories;
  }, [apiCategories, adminCategories]);

  const collections = useMemo(() => {
    if (!apiCollections || isBackendSynced("collections")) return adminCollections;
    const rawAdminCols = readStorage(ADMIN_KEYS.collections, null);
    const hasEdits =
      rawAdminCols &&
      (Object.keys(rawAdminCols.overrides || {}).length > 0 ||
        (rawAdminCols.additions || []).length > 0 ||
        (rawAdminCols.deleted || []).length > 0);
    return hasEdits ? adminCollections : apiCollections;
  }, [apiCollections, adminCollections]);

  const productById = useMemo(
    () => new Map(products.map((product) => [product.id, product])),
    [products]
  );
  const productBySlug = useMemo(
    () => new Map(products.map((product) => [product.slug, product])),
    [products]
  );

  const wishlist = useMemo(() => {
    const ids = new Set();
    wishlistItems.forEach((item) => {
      const matched = productBySlug.get(item.slug);
      const id = matched?.id ?? item.id;
      if (typeof id === "number" || typeof id === "string") ids.add(id);
    });
    return ids;
  }, [wishlistItems, productBySlug]);

  const [compare, setCompare] = useState(() =>
    filterValidIds(readStorage("wh-compare", []), productById, MAX_COMPARE)
  );
  const [recent, setRecent] = useState(() =>
    filterValidIds(readStorage("wh-recent", []), productById, 8)
  );
  const [toast, setToast] = useState("");

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(timer);
  }, [toast]);

  // The compare bar survives a reload.
  useEffect(() => writeStorage("wh-compare", compare), [compare]);

  // One-time lift of the old `wh-wishlist` id list (written by this provider
  // before the wishlist was unified) into WishlistContext.
  const migratedWishlist = useRef(false);
  useEffect(() => {
    if (migratedWishlist.current) return;
    migratedWishlist.current = true;
    const legacy = filterValidIds(readStorage("wh-wishlist", []), productById);
    if (!legacy.length) return;
    legacy.forEach((id) => {
      const product = productById.get(id);
      if (product) addWishlistItem(toWishlistItem(product));
    });
    try {
      localStorage.removeItem("wh-wishlist");
    } catch {
      /* storage unavailable — nothing to clean up */
    }
  }, [addWishlistItem, productById]);

  const notify = useCallback((message) => setToast(message), []);
  const clearCompare = useCallback(() => setCompare([]), []);

  const toggleWish = useCallback(
    (product) => {
      const wasWished = wishlist.has(product.id);
      toggleWishlistItem(toWishlistItem(product));
      notify(wasWished ? "Removed from wishlist." : "Saved to your wishlist.");
    },
    [wishlist, toggleWishlistItem, notify]
  );

  const toggleCompare = useCallback(
    (product) => {
      if (compare.includes(product.id)) {
        setCompare(compare.filter((id) => id !== product.id));
      } else if (compare.length >= MAX_COMPARE) {
        notify(`You can compare up to ${MAX_COMPARE} products.`);
      } else {
        setCompare([...compare, product.id]);
      }
    },
    [compare, notify]
  );

  /** Add one product/size to the cart. Returns true on success, false otherwise. */
  const addToCart = useCallback(
    (product, qty = 1, size = product.sizes?.[0], silent = false) => {
      if (product.sizes?.length && !product.sizes.includes(size)) return false;
      if (!Number.isInteger(qty) || qty < 1) return false;
      const unitPrice = getUnitPrice(product, size);
      if (unitPrice === null) {
        notify("Price unavailable for this size. Please choose another size.");
        return false;
      }
      const inCart = items.find((i) => i.slug === product.slug && i.size === size)?.qty ?? 0;
      if (inCart + qty > MAX_QTY) {
        notify("This size already has the maximum quantity in your cart.");
        return false;
      }
      addItem(
        {
          slug: product.slug,
          name: product.name,
          price: unitPrice,
          image: product.image,
          stock: product.stock ?? 99,
        },
        qty,
        size
      );
      if (!silent) notify(`${product.name} added to cart.`);
      return true;
    },
    [addItem, items, notify]
  );

  const trackViewed = useCallback((id) => {
    setRecent((current) => {
      if (current[0] === id) return current;
      const next = [id, ...current.filter((x) => x !== id)].slice(0, 8);
      writeStorage("wh-recent", next);
      return next;
    });
  }, []);

  /** For the wishlist page (Dev 4): move a saved product to the cart. */
  const moveWishlistToCart = useCallback(
    (product, size) => {
      if (!wishlist.has(product.id)) return false;
      if (!addToCart(product, 1, size, true)) return false;
      removeWishlistItem(product.slug);
      notify(`${product.name} moved to cart.`);
      return true;
    },
    [wishlist, addToCart, removeWishlistItem, notify]
  );

  /** Catalogue products → props for the shared <ProductCard />. */
  const cards = useCallback(
    (list) =>
      list.map((product) =>
        toCardProps(product, { wished: wishlist.has(product.id), compared: compare.includes(product.id) })
      ),
    [wishlist, compare]
  );

  /** Handlers to spread on <ProductGrid /> (the card passes the product id). */
  const cardHandlers = useMemo(
    () => ({
      onAddToCart: (id) => {
        const product = productById.get(id);
        // Throwing resets the card's button; the toast already explained why.
        if (!product || !addToCart(product, 1, product.sizes?.[0])) throw new Error("Unavailable");
      },
      onToggleWishlist: (id) => {
        const product = productById.get(id);
        if (product) toggleWish(product);
      },
      onToggleCompare: (id) => {
        const product = productById.get(id);
        if (product) toggleCompare(product);
      }
    }),
    [productById, addToCart, toggleWish, toggleCompare]
  );

  const value = useMemo(
    () => ({
      products,
      categories,
      collections,
      catalogLoading,
      wishlist,
      compare,
      recent,
      notify,
      toggleWish,
      toggleCompare,
      clearCompare,
      trackViewed,
      addToCart,
      moveWishlistToCart,
      cards,
      cardHandlers
    }),
    [
      products,
      categories,
      collections,
      catalogLoading,
      wishlist,
      compare,
      recent,
      notify,
      toggleWish,
      toggleCompare,
      clearCompare,
      trackViewed,
      addToCart,
      moveWishlistToCart,
      cards,
      cardHandlers
    ]
  );

  return (
    <ShopContext.Provider value={value}>
      {children}
      <Toast message={toast} />
      <CompareBar clear={clearCompare} />
    </ShopContext.Provider>
  );
}

export default ShopProvider;
