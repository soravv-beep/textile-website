/**
 * adminStore — the single data layer for admin-managed content.
 *
 * Seed data from src/data stays read-only. Admin changes are saved to
 * versioned localStorage keys as overrides, additions and tombstones:
 *   wovenhaat_admin_products_v1     { version, overrides, additions, deleted }
 *   wovenhaat_admin_collections_v1  { version, overrides, additions, deleted }
 *   wovenhaat_admin_journal_v1      { version, overrides, additions, deleted }
 *   wovenhaat_admin_enquiries_v1    { version, overrides }  (status + notes)
 *
 * Every consumer reads the merged result from one in-memory cache. Mutations
 * are async so a real API can replace the storage internals later without
 * changing any screen. All public functions return Promises (except the
 * synchronous getSnapshot()/subscribe() pair used by React).
 */
import {
  products as seedCatalogProducts,
  categories as seedCatalogCategories,
  collections as seedCatalogCollections
} from "../data/catalog.js";
import { CATEGORIES as seedMenuCategories } from "../data/collections.js";
import { CATEGORIES as seedHomeCategories } from "../data/categories.js";
import {
  JOURNAL_POSTS as seedJournalPosts,
  JOURNAL_CATEGORIES,
  JOURNAL_SWATCHES
} from "../data/journalContent.js";
import { journalPath, collectionPath } from "../constants/routes.js";
import apiClient, { getAuthToken } from "./apiClient.js";

const VERSION = 1;
const STORAGE_PREFIX = "wovenhaat_admin_";
const BULK_ENQUIRY_KEY = "wovenhaat.bulkEnquiries";

export const ADMIN_KEYS = {
  products: `${STORAGE_PREFIX}products_v1`,
  collections: `${STORAGE_PREFIX}collections_v1`,
  journal: `${STORAGE_PREFIX}journal_v1`,
  enquiries: `${STORAGE_PREFIX}enquiries_v1`
};

const LEGACY_KEYS = ["wh_admin_products", "wh_admin_collections", "wh_admin_journal"];

export const DEFAULT_PRODUCT_IMAGE = "/product-images-v2/jaipur-handwoven-cotton-rug-room-image.jpg";

/* ------------------------------------------------------------------ */
/* Small utilities                                                     */
/* ------------------------------------------------------------------ */

export function slugify(value) {
  return String(value || "")
    .toLowerCase()
    .trim()
    .replace(/['"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function estimateReadMinutes(sections = []) {
  const text = sections
    .map((s) => [s.heading, ...(s.paragraphs || []), s.quote].filter(Boolean).join(" "))
    .join(" ");
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(words / 200));
}

const isObject = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const uid = (prefix) => `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

function storageAvailable() {
  return typeof window !== "undefined" && !!window.localStorage;
}

function readJSON(key) {
  if (!storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJSON(key, value) {
  if (!storageAvailable()) throw new Error("Storage is not available in this browser.");
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (error) {
    const quota =
      error?.name === "QuotaExceededError" ||
      error?.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error?.code === 22;
    throw new Error(
      quota
        ? "Storage is full. Remove some large images or reset to demo data, then try again."
        : "Could not save changes. Browser storage is blocked or unavailable."
    );
  }
}

/* ------------------------------------------------------------------ */
/* Schema normalisation + migration                                    */
/* ------------------------------------------------------------------ */

function emptyStore() {
  return { version: VERSION, overrides: {}, additions: [], deleted: [] };
}

function normalizeEntityStore(raw) {
  if (!isObject(raw)) return emptyStore();
  let source = raw;
  /* v0 shape: { items: [...] } — migrate additions and keep tombstones. */
  if (source.version === 0 || (source.version === undefined && Array.isArray(source.items))) {
    source = {
      version: VERSION,
      overrides: {},
      additions: source.items.filter(isObject),
      deleted: Array.isArray(source.deleted) ? source.deleted.map(String) : []
    };
  }
  if (source.version !== VERSION) return emptyStore();
  const overrides = {};
  if (isObject(source.overrides)) {
    Object.entries(source.overrides).forEach(([key, value]) => {
      if (isObject(value)) overrides[key] = value;
    });
  }
  return {
    version: VERSION,
    overrides,
    additions: Array.isArray(source.additions) ? source.additions.filter(isObject) : [],
    deleted: Array.isArray(source.deleted) ? source.deleted.map(String) : []
  };
}

function loadStore(key) {
  return normalizeEntityStore(readJSON(key));
}

function loadMetaStore(key) {
  const raw = readJSON(key);
  if (!isObject(raw) || raw.version !== VERSION || !isObject(raw.overrides)) {
    return { version: VERSION, overrides: {} };
  }
  const overrides = {};
  Object.entries(raw.overrides).forEach(([ref, value]) => {
    if (isObject(value)) overrides[ref] = value;
  });
  return { version: VERSION, overrides };
}

/* ------------------------------------------------------------------ */
/* Seed records                                                        */
/* ------------------------------------------------------------------ */

const seedProductRecords = seedCatalogProducts.map((product) => ({
  id: product.id,
  seed: true,
  slug: product.slug,
  name: product.name,
  category: product.category,
  shortDescription: product.description,
  description: product.description,
  material: product.material,
  care: product.fabric?.care || "Gentle hand wash in cold water. Dry flat in shade.",
  price: product.price,
  oldPrice: product.oldPrice ?? null,
  sizes: [...(product.sizes || [])],
  sizePrices: { ...(product.sizePrices || {}) },
  stock: product.stock ?? 20,
  badge: product.badge || "",
  featured: product.badge === "Bestseller",
  status: "published",
  seoTitle: `${product.name} | WovenHaat`,
  seoDescription: product.description,
  images: [{ url: product.image, alt: product.name }],
  color: product.color,
  createdAt: null,
  updatedAt: null
}));

const homeBySlug = new Map(seedHomeCategories.map((c) => [c.slug, c]));
const menuBySlug = new Map(seedMenuCategories.map((c) => [c.slug, c]));

const seedCollectionRecords = [
  ...seedCatalogCategories.map((category, index) => {
    const menu = menuBySlug.get(category.slug) || {};
    const home = homeBySlug.get(category.slug);
    return {
      id: `cat-${category.slug}`,
      seed: true,
      name: category.name,
      slug: category.slug,
      description: category.description || menu.desc || "",
      banner: category.image || "",
      type: "category",
      productIds: [],
      order: index,
      status: "published",
      tone: menu.tone || "",
      noun: menu.noun || "",
      tagline: menu.tagline || "",
      types: menu.types || [],
      sizes: menu.sizes || [],
      care: menu.care || [],
      homeImage: home?.image || "",
      homeAlt: home?.alt || category.name
    };
  }),
  ...seedCatalogCollections.map((collection, index) => ({
    id: `col-${collection.slug}`,
    seed: true,
    name: collection.name,
    slug: collection.slug,
    description: collection.description || "",
    banner: collection.image || "",
    type: (collection.group || "Themed").toLowerCase() === "seasonal" ? "seasonal" : "themed",
    productIds: [],
    match: collection.match || [],
    order: seedCatalogCategories.length + index,
    status: "published"
  }))
];

function normalizeSection(section, index) {
  const heading = String(section?.heading || "").trim() || `Section ${index + 1}`;
  const paragraphs = Array.isArray(section?.paragraphs)
    ? section.paragraphs.map((p) => String(p || "").trim()).filter(Boolean)
    : String(section?.paragraphs || "")
        .split(/\n\s*\n/)
        .map((p) => p.trim())
        .filter(Boolean);
  return {
    id: section?.id || slugify(heading) || `section-${index + 1}`,
    heading,
    paragraphs: paragraphs.length ? paragraphs : [""],
    quote: section?.quote || "",
    quoteAuthor: section?.quoteAuthor || "",
    image: section?.image || "",
    imageCaption: section?.imageCaption || ""
  };
}

const seedPostRecords = seedJournalPosts.map((post, index) => ({
  id: post.slug,
  seed: true,
  slug: post.slug,
  title: post.title,
  category: post.category,
  label: post.label || post.category,
  excerpt: post.excerpt,
  authorName: post.author?.name || "WovenHaat Editorial",
  authorRole: post.author?.role || "Editorial team",
  authorAvatar: post.author?.avatar || "",
  date: post.date,
  readMinutes: post.readMinutes || 5,
  featured: !!post.featured,
  cover: post.cover,
  alt: post.alt || post.title,
  status: "published",
  sections: (post.sections || []).map(normalizeSection),
  tags: post.tags || [],
  productIds: post.productIds || [],
  swatches: post.swatches || [],
  order: index
}));

/* ------------------------------------------------------------------ */
/* Merge helpers                                                       */
/* ------------------------------------------------------------------ */

function mergeRecords(seedRecords, store) {
  const deleted = new Set(store.deleted);
  const merged = [];
  seedRecords.forEach((seed) => {
    const key = String(seed.id);
    if (deleted.has(key)) return;
    const override = store.overrides[key];
    merged.push(override ? { ...seed, ...override, seed: true } : seed);
  });
  store.additions.forEach((item) => {
    const key = String(item.id);
    if (!deleted.has(key)) merged.push(item);
  });
  return merged;
}

function nextNumericId(records) {
  return records.reduce((max, item) => Math.max(max, Number(item.id) || 0), 0) + 1;
}

function toStorefrontProduct(record, seed) {
  const sizes = Array.isArray(record.sizes) && record.sizes.length
    ? record.sizes
    : seed?.sizes?.length
      ? seed.sizes
      : ["Standard"];
  const fallbackPrice = Number(record.price) || Number(seed?.price) || 0;
  const sizePrices = {};
  sizes.forEach((size) => {
    const fromRecord = Number(record.sizePrices?.[size]);
    const fromSeed = Number(seed?.sizePrices?.[size]);
    const value = Number.isFinite(fromRecord) && fromRecord > 0
      ? fromRecord
      : Number.isFinite(fromSeed) && fromSeed > 0
        ? fromSeed
        : fallbackPrice;
    if (value > 0) sizePrices[size] = value;
  });
  const price = sizePrices[sizes[0]] ?? fallbackPrice;
  const images = Array.isArray(record.images)
    ? record.images.filter((img) => img && img.url)
    : [];
  const mainImage = images[0]?.url || seed?.image || DEFAULT_PRODUCT_IMAGE;
  const material = record.material || seed?.material || "Cotton";
  const stock = Number.isFinite(Number(record.stock)) ? Number(record.stock) : seed?.stock ?? 20;
  const oldPrice = Number(record.oldPrice);
  return {
    ...(seed || {}),
    id: record.id,
    slug: record.slug,
    name: record.name,
    category: record.category || seed?.category || "Rugs",
    material,
    color: record.color || seed?.color || "Natural",
    sizes,
    sizePrices,
    price,
    oldPrice: Number.isFinite(oldPrice) && oldPrice > 0 ? oldPrice : null,
    stock,
    inStock: stock > 0,
    badge: record.badge || "",
    featured: !!record.featured,
    status: record.status || "published",
    description: record.description || seed?.description || "",
    shortDescription: record.shortDescription || seed?.description || "",
    seoTitle: record.seoTitle || seed?.seoTitle || "",
    seoDescription: record.seoDescription || seed?.seoDescription || "",
    images,
    image: mainImage,
    altImage: images[1]?.url || mainImage,
    imageAlt: images[0]?.alt || record.name,
    fabric: {
      material,
      weave: seed?.fabric?.weave || "Handloom",
      pile: seed?.fabric?.pile || "Flatweave",
      weight: seed?.fabric?.weight || "—",
      care: record.care || seed?.fabric?.care || "Gentle hand wash in cold water. Dry flat in shade."
    },
    dmc: seed?.dmc || "—",
    rating: seed?.rating ?? 4.6,
    reviews: seed?.reviews ?? 0,
    productType: seed?.productType || record.category || "Textile",
    style: seed?.style || "",
    createdAt: record.createdAt || null,
    updatedAt: record.updatedAt || null
  };
}

function toJournalPost(record) {
  const sections = (record.sections || []).map(normalizeSection);
  return {
    slug: record.slug,
    to: journalPath(record.slug),
    label: record.label || record.category || "Journal",
    category: record.category,
    title: record.title,
    excerpt: record.excerpt || "",
    date: record.date || "",
    readMinutes: record.readMinutes || estimateReadMinutes(sections),
    featured: !!record.featured,
    author: {
      name: record.authorName || "WovenHaat Editorial",
      role: record.authorRole || "Editorial team",
      avatar: record.authorAvatar || seedJournalPosts[0]?.author?.avatar || ""
    },
    cover: record.cover || DEFAULT_PRODUCT_IMAGE,
    alt: record.alt || record.title,
    tags: record.tags || [],
    productIds: record.productIds || [],
    swatches: record.swatches?.length ? record.swatches : JOURNAL_SWATCHES,
    toc: sections.map((section) => ({ id: section.id, title: section.heading })),
    sections
  };
}

/* ------------------------------------------------------------------ */
/* Cache + subscription                                                */
/* ------------------------------------------------------------------ */

let snapshot = null;
const listeners = new Set();
let storageBound = false;
const backendState = {
  products: null,
  collections: null,
  journal: null,
  enquiries: null,
};

function isAdminSession() {
  if (!getAuthToken()) return false;
  const user = readJSON("wovenhaat_user");
  return user?.role === "admin";
}

function normalizeBackendProduct(raw) {
  if (!raw || typeof raw !== "object") return null;
  const name = String(raw.name || "Untitled Product");
  const images = Array.isArray(raw.images) && raw.images.length > 0
    ? raw.images
        .map((img) =>
          typeof img === "string"
            ? { url: img, alt: name }
            : img?.url
              ? { url: String(img.url), alt: String(img.alt || name) }
              : null
        )
        .filter(Boolean)
    : raw.image
      ? [{ url: String(raw.image), alt: name }]
      : [];
  const categoryName =
    typeof raw.category === "object" && raw.category !== null
      ? String(raw.category.name || "")
      : String(raw.category || "");
  return {
    id: raw._id || raw.catalogId || raw.id || raw.slug || `prod-${Date.now()}`,
    _id: raw._id || null,
    catalogId: raw.catalogId ?? null,
    seed: false,
    slug: String(raw.slug || raw._id || ""),
    name,
    category: categoryName,
    shortDescription: String(raw.shortDescription || raw.description || ""),
    description: String(raw.description || ""),
    material: String(raw.material || raw.fabric?.material || ""),
    care: String(raw.care || raw.fabric?.care || ""),
    price: Number(raw.price) || 0,
    oldPrice: raw.oldPrice ?? raw.compareAtPrice ?? null,
    sizes: Array.isArray(raw.sizes) && raw.sizes.length ? raw.sizes : ["Standard"],
    sizePrices: raw.sizePrices && typeof raw.sizePrices === "object" ? raw.sizePrices : {},
    stock: Number(raw.stock) || 0,
    badge: String(raw.badge || ""),
    featured: !!raw.featured,
    status: raw.status === "draft" ? "draft" : "published",
    seoTitle: String(raw.seoTitle || ""),
    seoDescription: String(raw.seoDescription || ""),
    images,
    color: String(raw.color || ""),
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  };
}

function normalizeBackendCollection(raw, index = 0) {
  if (!raw || typeof raw !== "object") return null;
  const type = ["category", "themed", "seasonal"].includes(raw.type)
    ? raw.type
    : raw.group === "Seasonal"
      ? "seasonal"
      : "themed";
  return {
    id: raw._id || raw.id || raw.slug || `col-${index}`,
    _id: raw._id || null,
    seed: false,
    name: String(raw.name || "Untitled Collection"),
    slug: String(raw.slug || raw._id || `col-${index}`),
    description: String(raw.description || ""),
    banner: String(raw.image || raw.banner || ""),
    type,
    productIds: Array.isArray(raw.productIds) ? raw.productIds : [],
    order: Number(raw.order ?? index) || 0,
    status: raw.status === "draft" ? "draft" : "published",
    match: Array.isArray(raw.match) ? raw.match : [],
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  };
}

function normalizeBackendPost(raw, index = 0) {
  if (!raw || typeof raw !== "object") return null;
  const title = String(raw.title || "Untitled Story");
  return {
    id: raw._id || raw.slug || `post-${index}`,
    _id: raw._id || null,
    seed: false,
    slug: String(raw.slug || raw._id || `post-${index}`),
    title,
    category: String(raw.category || "Colour Guides"),
    label: String(raw.label || raw.category || "Colour Guides"),
    excerpt: String(raw.excerpt || ""),
    authorName: String(raw.author?.name || "WovenHaat Editorial"),
    authorRole: String(raw.author?.role || "Editorial team"),
    authorAvatar: String(raw.author?.avatar || ""),
    date: String(raw.date || ""),
    readMinutes: Number(raw.readMinutes) || 5,
    featured: !!raw.featured,
    cover: String(raw.cover || ""),
    alt: String(raw.alt || title),
    status: raw.status === "draft" ? "draft" : "published",
    sections: (Array.isArray(raw.sections) ? raw.sections : []).map(normalizeSection),
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    productIds: Array.isArray(raw.productIds) ? raw.productIds : [],
    swatches: Array.isArray(raw.swatches) ? raw.swatches : [],
    order: index,
    createdAt: raw.createdAt || null,
    updatedAt: raw.updatedAt || null,
  };
}

function normalizeBackendEnquiry(raw) {
  if (!raw || typeof raw !== "object") return null;
  return {
    reference: String(raw.reference || raw._id || ""),
    _id: raw._id || null,
    payload: raw,
    savedAt: raw.createdAt || "",
    status: String(raw.status || "new"),
    notes: String(raw.adminNotes || raw.notes || ""),
    updatedAt: raw.updatedAt || "",
  };
}

export function isBackendSynced(resource) {
  return Array.isArray(backendState[resource]);
}

export async function syncAdminFromBackend({ force = false } = {}) {
  if (!getAuthToken() || (!force && !isAdminSession())) return false;
  try {
    const [prodRes, colRes, postRes, enqRes] = await Promise.allSettled([
      apiClient.get("/admin/products"),
      apiClient.get("/admin/collections"),
      apiClient.get("/admin/journal"),
      apiClient.get("/admin/enquiries"),
    ]);

    if (prodRes.status === "fulfilled" && Array.isArray(prodRes.value?.products)) {
      backendState.products = prodRes.value.products
        .map(normalizeBackendProduct)
        .filter(Boolean);
    }

    if (colRes.status === "fulfilled" && Array.isArray(colRes.value?.collections)) {
      const apiCols = colRes.value.collections
        .map((c, idx) => normalizeBackendCollection(c, idx))
        .filter(Boolean);
      const hasCategory = apiCols.some((c) => c.type === "category");
      const seedCats = hasCategory
        ? []
        : seedCollectionRecords.filter((c) => c.type === "category");
      backendState.collections = [...seedCats, ...apiCols];
    }

    if (postRes.status === "fulfilled" && Array.isArray(postRes.value?.posts)) {
      backendState.journal = postRes.value.posts
        .map((p, idx) => normalizeBackendPost(p, idx))
        .filter(Boolean);
    }

    if (enqRes.status === "fulfilled" && Array.isArray(enqRes.value?.bulkEnquiries)) {
      backendState.enquiries = enqRes.value.bulkEnquiries
        .map(normalizeBackendEnquiry)
        .filter(Boolean);
    }

    notify();
    return true;
  } catch {
    return false;
  }
}

function buildSnapshot() {
  const productStore = loadStore(ADMIN_KEYS.products);
  const collectionStore = loadStore(ADMIN_KEYS.collections);
  const journalStore = loadStore(ADMIN_KEYS.journal);
  const enquiryStore = loadMetaStore(ADMIN_KEYS.enquiries);

  const useBackend = isAdminSession();
  const mergedProductRecords = useBackend
    ? (Array.isArray(backendState.products) ? backendState.products : mergeRecords(seedProductRecords, productStore))
    : mergeRecords(seedProductRecords, productStore);
  const mergedCollectionRecords = useBackend
    ? (Array.isArray(backendState.collections) ? backendState.collections : mergeRecords(seedCollectionRecords, collectionStore))
    : mergeRecords(seedCollectionRecords, collectionStore);
  const mergedJournalRecords = useBackend
    ? (Array.isArray(backendState.journal) ? backendState.journal : mergeRecords(seedPostRecords, journalStore))
    : mergeRecords(seedPostRecords, journalStore);

  const seedProductById = new Map(seedCatalogProducts.map((p) => [String(p.id), p]));
  /* New admin products go first so they are visible on Shop without paging,
     while seed products keep their original catalogue order. */
  const publishedProducts = mergedProductRecords
    .filter((record) => record.status !== "draft")
    .sort((a, b) => Number(a.seed === false ? 0 : 1) - Number(b.seed === false ? 0 : 1))
    .map((record) =>
      toStorefrontProduct(record, seedProductById.get(String(record.catalogId ?? record.id)))
    );

  const publishedCollections = mergedCollectionRecords
    .filter((record) => record.status !== "draft")
    .sort((a, b) => (Number(a.order) || 0) - (Number(b.order) || 0));

  const categories = publishedCollections
    .filter((record) => record.type === "category")
    .map((record) => ({
      name: record.name,
      slug: record.slug,
      image: record.banner || record.homeImage || DEFAULT_PRODUCT_IMAGE,
      description: record.description || "",
      productIds: record.productIds || []
    }));

  const collections = publishedCollections
    .filter((record) => record.type !== "category")
    .map((record) => ({
      name: record.name,
      slug: record.slug,
      group: record.type === "seasonal" ? "Seasonal" : "Themed",
      image: record.banner || DEFAULT_PRODUCT_IMAGE,
      description: record.description || "",
      match: record.match || [],
      productIds: record.productIds || []
    }));

  /* The Home band is a fixed four-column layout, so it keeps the four seed
     categories in their original order. Admin edits (name, image, alt) and
     unpublish/delete changes still come through; extra categories stay off
     Home. */
  const homeCategories = seedHomeCategories
    .map((home) => {
      const record = publishedCollections.find(
        (item) => item.type === "category" && item.slug === home.slug
      );
      if (!record) return null;
      return {
        slug: record.slug,
        name: record.name,
        to: collectionPath(record.slug),
        image: record.homeImage || home.image,
        alt: record.homeAlt || home.alt
      };
    })
    .filter(Boolean);

  const journalPosts = mergedJournalRecords
    .filter((record) => record.status !== "draft")
    .map(toJournalPost);

  const teaserDate = (value) => {
    const time = new Date(value || 0).getTime();
    return Number.isFinite(time) ? time : 0;
  };
  const journalTeaser = [...journalPosts]
    .sort((a, b) => teaserDate(b.date) - teaserDate(a.date))
    .slice(0, 3)
    .map((post) => ({
    slug: post.slug,
    to: post.to,
    label: post.label || post.category,
    title: post.title,
      image: post.cover,
      alt: post.alt
    }));

  const journalCategories = [
    JOURNAL_CATEGORIES[0] || "All Stories",
    ...new Set([
      ...JOURNAL_CATEGORIES.slice(1),
      ...journalPosts.map((post) => post.category).filter(Boolean)
    ])
  ];

  const bulkRaw = readJSON(BULK_ENQUIRY_KEY);
  const bulkList = Array.isArray(bulkRaw) ? bulkRaw.filter(isObject) : [];
  const localEnquiries = bulkList
    .map((entry, index) => {
      const reference = entry.reference || `ENQ-${index + 1}`;
      const meta = enquiryStore.overrides[reference] || {};
      const payload = isObject(entry.payload) ? entry.payload : {};
      return {
        reference,
        payload,
        savedAt: entry.savedAt || "",
        status: meta.status || "new",
        notes: meta.notes || "",
        updatedAt: meta.updatedAt || ""
      };
    })
    .reverse();

  const enquiries = (() => {
    if (!Array.isArray(backendState.enquiries)) return localEnquiries;
    const seen = new Set(backendState.enquiries.map((e) => e.reference));
    return [
      ...backendState.enquiries,
      ...localEnquiries.filter((e) => !seen.has(e.reference)),
    ];
  })();

  return {
    admin: {
      products: mergedProductRecords,
      collections: mergedCollectionRecords,
      journal: mergedJournalRecords,
      enquiries
    },
    storefront: {
      products: publishedProducts,
      categories,
      collections,
      homeCategories,
      journalPosts,
      journalTeaser,
      journalCategories
    }
  };
}

export function getSnapshot() {
  if (!snapshot) snapshot = buildSnapshot();
  return snapshot;
}

function notify() {
  snapshot = null;
  listeners.forEach((listener) => listener());
}

function bindStorage() {
  if (storageBound || typeof window === "undefined") return;
  storageBound = true;
  window.addEventListener("storage", (event) => {
    if (
      event.key === BULK_ENQUIRY_KEY ||
      Object.values(ADMIN_KEYS).includes(event.key) ||
      event.key === null
    ) {
      notify();
    }
  });
}

export function subscribe(listener) {
  bindStorage();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Force a re-read from storage / backend (for example after a bulk enquiry is saved). */
export function refreshAdminData() {
  notify();
  if (isAdminSession()) {
    syncAdminFromBackend();
  }
}

export function getSeedId(resource, id) {
  const list =
    resource === "products"
      ? seedProductRecords
      : resource === "collections"
        ? seedCollectionRecords
        : seedPostRecords;
  return list.some((item) => String(item.id) === String(id));
}

/* ------------------------------------------------------------------ */
/* Products API                                                        */
/* ------------------------------------------------------------------ */

export async function listProducts() {
  return getSnapshot().admin.products.map((p) => ({ ...p }));
}

export async function getProduct(id) {
  return getSnapshot().admin.products.find((p) => String(p.id) === String(id)) || null;
}

function validateSlugUnique(list, slug, ignoreId) {
  const exists = list.some(
    (item) => item.slug === slug && String(item.id) !== String(ignoreId)
  );
  if (exists) throw new Error(`The slug "${slug}" is already in use. Choose another one.`);
}

export async function createProduct(input) {
  if (isAdminSession()) {
    const data = await apiClient.post("/admin/products", {
      ...input,
      status: input.status === "draft" ? "draft" : "active",
    });
    const record = normalizeBackendProduct(data.product);
    if (record) {
      backendState.products = [record, ...(backendState.products || [])];
      notify();
      return { ...record };
    }
  }
  const store = loadStore(ADMIN_KEYS.products);
  const merged = mergeRecords(seedProductRecords, store);
  const slug = slugify(input.slug || input.name);
  if (!input.name?.trim()) throw new Error("Product name is required.");
  if (!slug) throw new Error("Product slug is required.");
  validateSlugUnique(merged, slug, null);
  const now = new Date().toISOString();
  const record = {
    ...input,
    id: nextNumericId(merged),
    seed: false,
    slug,
    status: input.status === "draft" ? "draft" : "published",
    createdAt: now,
    updatedAt: now
  };
  store.additions.push(record);
  writeJSON(ADMIN_KEYS.products, store);
  notify();
  return { ...record };
}

export async function updateProduct(id, input) {
  if (isAdminSession()) {
    const data = await apiClient.put(`/admin/products/${encodeURIComponent(id)}`, {
      ...input,
      status: input.status === "draft" ? "draft" : "active",
    });
    const record = normalizeBackendProduct(data.product);
    if (record) {
      backendState.products = (backendState.products || []).map((item) =>
        String(item.id) === String(id) || String(item._id) === String(id) ? record : item
      );
      notify();
      return { ...record };
    }
  }
  const store = loadStore(ADMIN_KEYS.products);
  const merged = mergeRecords(seedProductRecords, store);
  const current = merged.find((p) => String(p.id) === String(id));
  if (!current) throw new Error("Product not found.");
  const slug = slugify(input.slug || input.name);
  if (!input.name?.trim()) throw new Error("Product name is required.");
  if (!slug) throw new Error("Product slug is required.");
  validateSlugUnique(merged, slug, id);
  const record = {
    ...current,
    ...input,
    id: current.id,
    seed: !!current.seed,
    slug,
    status: input.status === "draft" ? "draft" : "published",
    createdAt: current.createdAt || null,
    updatedAt: new Date().toISOString()
  };
  const key = String(id);
  if (store.additions.some((item) => String(item.id) === key)) {
    store.additions = store.additions.map((item) =>
      String(item.id) === key ? record : item
    );
  } else {
    store.overrides[key] = record;
  }
  writeJSON(ADMIN_KEYS.products, store);
  notify();
  return { ...record };
}

export async function removeProduct(id) {
  if (isAdminSession()) {
    await apiClient.delete(`/admin/products/${encodeURIComponent(id)}`);
    if (Array.isArray(backendState.products)) {
      backendState.products = backendState.products.filter(
        (item) => String(item.id) !== String(id) && String(item._id) !== String(id)
      );
    }
    notify();
    return { id };
  }
  const store = loadStore(ADMIN_KEYS.products);
  const key = String(id);
  store.overrides = Object.fromEntries(
    Object.entries(store.overrides).filter(([k]) => k !== key)
  );
  const wasAddition = store.additions.some((item) => String(item.id) === key);
  store.additions = store.additions.filter((item) => String(item.id) !== key);
  if (!wasAddition && getSeedId("products", id) && !store.deleted.includes(key)) {
    store.deleted.push(key);
  }
  writeJSON(ADMIN_KEYS.products, store);
  notify();
  return { id };
}

export async function duplicateProduct(id) {
  if (isAdminSession()) {
    const data = await apiClient.post(`/admin/products/${encodeURIComponent(id)}/duplicate`);
    const record = normalizeBackendProduct(data.product);
    if (record) {
      backendState.products = [record, ...(backendState.products || [])];
      notify();
      return { ...record };
    }
  }
  const source = await getProduct(id);
  if (!source) throw new Error("Product not found.");
  const store = loadStore(ADMIN_KEYS.products);
  const merged = mergeRecords(seedProductRecords, store);
  const baseSlug = `${source.slug}-copy`;
  let slug = baseSlug;
  let counter = 2;
  while (merged.some((item) => item.slug === slug)) {
    slug = `${baseSlug}-${counter}`;
    counter += 1;
  }
  const now = new Date().toISOString();
  const record = {
    ...source,
    id: nextNumericId(merged),
    seed: false,
    name: `${source.name} (copy)`,
    slug,
    status: "draft",
    createdAt: now,
    updatedAt: now
  };
  store.additions.push(record);
  writeJSON(ADMIN_KEYS.products, store);
  notify();
  return { ...record };
}

export async function bulkUpdateProducts(ids, patch) {
  if (isAdminSession()) {
    const apiPatch = {
      ...patch,
      ...(patch.status !== undefined
        ? { status: patch.status === "draft" ? "draft" : "active" }
        : {}),
    };
    const data = await apiClient.patch("/admin/products/bulk", { ids, patch: apiPatch });
    await syncAdminFromBackend();
    return { count: data.count ?? ids.length };
  }
  const store = loadStore(ADMIN_KEYS.products);
  const merged = mergeRecords(seedProductRecords, store);
  const idSet = new Set(ids.map(String));
  const now = new Date().toISOString();
  merged.forEach((current) => {
    const key = String(current.id);
    if (!idSet.has(key)) return;
    const record = { ...current, ...patch, updatedAt: now };
    if (store.additions.some((item) => String(item.id) === key)) {
      store.additions = store.additions.map((item) => (String(item.id) === key ? record : item));
    } else {
      store.overrides[key] = record;
    }
  });
  writeJSON(ADMIN_KEYS.products, store);
  notify();
  return { count: idSet.size };
}

export async function bulkDeleteProducts(ids) {
  if (isAdminSession()) {
    const data = await apiClient.post("/admin/products/bulk-delete", { ids });
    await syncAdminFromBackend();
    return { count: data.count ?? ids.length };
  }
  let count = 0;
  for (const id of ids) {
    await removeProduct(id);
    count += 1;
  }
  return { count };
}

/* ------------------------------------------------------------------ */
/* Collections API                                                     */
/* ------------------------------------------------------------------ */

export async function listCollections() {
  return getSnapshot().admin.collections.map((c) => ({ ...c }));
}

export async function getCollection(id) {
  return getSnapshot().admin.collections.find((c) => String(c.id) === String(id)) || null;
}

export async function createCollection(input) {
  if (isAdminSession() && input.type !== "category") {
    const data = await apiClient.post("/admin/collections", {
      ...input,
      image: input.image || input.banner || "",
      status: input.status === "draft" ? "draft" : "active",
    });
    const record = normalizeBackendCollection(data.collection);
    if (record) {
      backendState.collections = [record, ...(backendState.collections || [])];
      notify();
      return { ...record };
    }
  }
  const store = loadStore(ADMIN_KEYS.collections);
  const merged = mergeRecords(seedCollectionRecords, store);
  const slug = slugify(input.slug || input.name);
  if (!input.name?.trim()) throw new Error("Collection name is required.");
  if (!slug) throw new Error("Collection slug is required.");
  validateSlugUnique(merged, slug, null);
  const record = {
    ...input,
    id: uid("col"),
    seed: false,
    slug,
    type: ["category", "themed", "seasonal"].includes(input.type) ? input.type : "themed",
    productIds: Array.isArray(input.productIds) ? input.productIds : [],
    order: Number(input.order) || merged.length + 1,
    status: input.status === "draft" ? "draft" : "published",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  store.additions.push(record);
  writeJSON(ADMIN_KEYS.collections, store);
  notify();
  return { ...record };
}

export async function updateCollection(id, input) {
  if (isAdminSession() && !String(id).startsWith("cat-")) {
    const data = await apiClient.put(`/admin/collections/${encodeURIComponent(id)}`, {
      ...input,
      image: input.image || input.banner || "",
      status: input.status === "draft" ? "draft" : "active",
    });
    const record = normalizeBackendCollection(data.collection);
    if (record) {
      backendState.collections = (backendState.collections || []).map((item) =>
        String(item.id) === String(id) || String(item._id) === String(id) ? record : item
      );
      notify();
      return { ...record };
    }
  }
  const store = loadStore(ADMIN_KEYS.collections);
  const merged = mergeRecords(seedCollectionRecords, store);
  const current = merged.find((c) => String(c.id) === String(id));
  if (!current) throw new Error("Collection not found.");
  const slug = slugify(input.slug || input.name);
  if (!input.name?.trim()) throw new Error("Collection name is required.");
  if (!slug) throw new Error("Collection slug is required.");
  validateSlugUnique(merged, slug, id);
  const record = {
    ...current,
    ...input,
    id: current.id,
    seed: !!current.seed,
    slug,
    type: ["category", "themed", "seasonal"].includes(input.type) ? input.type : current.type,
    productIds: Array.isArray(input.productIds) ? input.productIds : current.productIds || [],
    order: Number(input.order) || 0,
    status: input.status === "draft" ? "draft" : "published",
    updatedAt: new Date().toISOString()
  };
  const key = String(id);
  if (store.additions.some((item) => String(item.id) === key)) {
    store.additions = store.additions.map((item) => (String(item.id) === key ? record : item));
  } else {
    store.overrides[key] = record;
  }
  writeJSON(ADMIN_KEYS.collections, store);
  notify();
  return { ...record };
}

export async function removeCollection(id) {
  if (isAdminSession() && !String(id).startsWith("cat-")) {
    await apiClient.delete(`/admin/collections/${encodeURIComponent(id)}`);
    if (Array.isArray(backendState.collections)) {
      backendState.collections = backendState.collections.filter(
        (item) => String(item.id) !== String(id) && String(item._id) !== String(id)
      );
    }
    notify();
    return { id };
  }
  const store = loadStore(ADMIN_KEYS.collections);
  const key = String(id);
  store.overrides = Object.fromEntries(Object.entries(store.overrides).filter(([k]) => k !== key));
  const wasAddition = store.additions.some((item) => String(item.id) === key);
  store.additions = store.additions.filter((item) => String(item.id) !== key);
  if (!wasAddition && getSeedId("collections", id) && !store.deleted.includes(key)) {
    store.deleted.push(key);
  }
  writeJSON(ADMIN_KEYS.collections, store);
  notify();
  return { id };
}

export async function duplicateCollection(id) {
  if (isAdminSession() && !String(id).startsWith("cat-")) {
    const data = await apiClient.post(`/admin/collections/${encodeURIComponent(id)}/duplicate`);
    const record = normalizeBackendCollection(data.collection);
    if (record) {
      backendState.collections = [record, ...(backendState.collections || [])];
      notify();
      return { ...record };
    }
  }
  const source = await getCollection(id);
  if (!source) throw new Error("Collection not found.");
  const store = loadStore(ADMIN_KEYS.collections);
  const merged = mergeRecords(seedCollectionRecords, store);
  const baseSlug = `${source.slug}-copy`;
  let slug = baseSlug;
  let counter = 2;
  while (merged.some((item) => item.slug === slug)) {
    slug = `${baseSlug}-${counter}`;
    counter += 1;
  }
  const record = {
    ...source,
    id: uid("col"),
    seed: false,
    name: `${source.name} (copy)`,
    slug,
    status: "draft",
    order: (Number(source.order) || merged.length) + 1,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  store.additions.push(record);
  writeJSON(ADMIN_KEYS.collections, store);
  notify();
  return { ...record };
}

/* ------------------------------------------------------------------ */
/* Journal API                                                         */
/* ------------------------------------------------------------------ */

export async function listPosts() {
  return getSnapshot().admin.journal.map((p) => ({ ...p }));
}

export async function getPost(id) {
  return getSnapshot().admin.journal.find((p) => String(p.id) === String(id)) || null;
}

export async function createPost(input) {
  if (isAdminSession()) {
    const sections = (input.sections || []).map(normalizeSection);
    const data = await apiClient.post("/admin/journal", {
      ...input,
      sections,
      readMinutes: Number(input.readMinutes) || estimateReadMinutes(sections),
      status: input.status === "draft" ? "draft" : "published",
    });
    const record = normalizeBackendPost(data.post);
    if (record) {
      backendState.journal = [record, ...(backendState.journal || [])];
      notify();
      return { ...record };
    }
  }
  const store = loadStore(ADMIN_KEYS.journal);
  const merged = mergeRecords(seedPostRecords, store);
  const slug = slugify(input.slug || input.title);
  if (!input.title?.trim()) throw new Error("Post title is required.");
  if (!slug) throw new Error("Post slug is required.");
  validateSlugUnique(merged, slug, null);
  const sections = (input.sections || []).map(normalizeSection);
  const record = {
    ...input,
    id: uid("post"),
    seed: false,
    slug,
    sections,
    readMinutes: Number(input.readMinutes) || estimateReadMinutes(sections),
    status: input.status === "draft" ? "draft" : "published",
    order: merged.length,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  store.additions.push(record);
  writeJSON(ADMIN_KEYS.journal, store);
  notify();
  return { ...record };
}

export async function updatePost(id, input) {
  if (isAdminSession()) {
    const sections = (input.sections || []).map(normalizeSection);
    const data = await apiClient.put(`/admin/journal/${encodeURIComponent(id)}`, {
      ...input,
      sections,
      readMinutes: Number(input.readMinutes) || estimateReadMinutes(sections),
      status: input.status === "draft" ? "draft" : "published",
    });
    const record = normalizeBackendPost(data.post);
    if (record) {
      backendState.journal = (backendState.journal || []).map((item) =>
        String(item.id) === String(id) || String(item._id) === String(id) ? record : item
      );
      notify();
      return { ...record };
    }
  }
  const store = loadStore(ADMIN_KEYS.journal);
  const merged = mergeRecords(seedPostRecords, store);
  const current = merged.find((p) => String(p.id) === String(id));
  if (!current) throw new Error("Post not found.");
  const slug = slugify(input.slug || input.title);
  if (!input.title?.trim()) throw new Error("Post title is required.");
  if (!slug) throw new Error("Post slug is required.");
  validateSlugUnique(merged, slug, id);
  const sections = (input.sections || []).map(normalizeSection);
  const record = {
    ...current,
    ...input,
    id: current.id,
    seed: !!current.seed,
    slug,
    sections,
    readMinutes: Number(input.readMinutes) || estimateReadMinutes(sections),
    status: input.status === "draft" ? "draft" : "published",
    updatedAt: new Date().toISOString()
  };
  const key = String(id);
  if (store.additions.some((item) => String(item.id) === key)) {
    store.additions = store.additions.map((item) => (String(item.id) === key ? record : item));
  } else {
    store.overrides[key] = record;
  }
  writeJSON(ADMIN_KEYS.journal, store);
  notify();
  return { ...record };
}

export async function removePost(id) {
  if (isAdminSession()) {
    await apiClient.delete(`/admin/journal/${encodeURIComponent(id)}`);
    if (Array.isArray(backendState.journal)) {
      backendState.journal = backendState.journal.filter(
        (item) => String(item.id) !== String(id) && String(item._id) !== String(id)
      );
    }
    notify();
    return { id };
  }
  const store = loadStore(ADMIN_KEYS.journal);
  const key = String(id);
  store.overrides = Object.fromEntries(Object.entries(store.overrides).filter(([k]) => k !== key));
  const wasAddition = store.additions.some((item) => String(item.id) === key);
  store.additions = store.additions.filter((item) => String(item.id) !== key);
  if (!wasAddition && getSeedId("journal", id) && !store.deleted.includes(key)) {
    store.deleted.push(key);
  }
  writeJSON(ADMIN_KEYS.journal, store);
  notify();
  return { id };
}

export async function duplicatePost(id) {
  if (isAdminSession()) {
    const data = await apiClient.post(`/admin/journal/${encodeURIComponent(id)}/duplicate`);
    const record = normalizeBackendPost(data.post);
    if (record) {
      backendState.journal = [record, ...(backendState.journal || [])];
      notify();
      return { ...record };
    }
  }
  const source = await getPost(id);
  if (!source) throw new Error("Post not found.");
  const store = loadStore(ADMIN_KEYS.journal);
  const merged = mergeRecords(seedPostRecords, store);
  const baseSlug = `${source.slug}-copy`;
  let slug = baseSlug;
  let counter = 2;
  while (merged.some((item) => item.slug === slug)) {
    slug = `${baseSlug}-${counter}`;
    counter += 1;
  }
  const record = {
    ...source,
    id: uid("post"),
    seed: false,
    slug,
    title: `${source.title} (copy)`,
    status: "draft",
    order: merged.length,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  store.additions.push(record);
  writeJSON(ADMIN_KEYS.journal, store);
  notify();
  return { ...record };
}

/* ------------------------------------------------------------------ */
/* Enquiries API                                                       */
/* ------------------------------------------------------------------ */

export async function listEnquiries() {
  return getSnapshot().admin.enquiries.map((e) => ({ ...e }));
}

export async function getEnquiry(reference) {
  return getSnapshot().admin.enquiries.find((e) => e.reference === reference) || null;
}

export async function updateEnquiry(reference, patch) {
  if (isAdminSession()) {
    try {
      const data = await apiClient.patch(`/admin/enquiries/${encodeURIComponent(reference)}`, {
        status: patch.status,
        adminNotes: patch.notes,
      });
      if (data?.enquiry) {
        const updated = normalizeBackendEnquiry(data.enquiry);
        if (Array.isArray(backendState.enquiries)) {
          backendState.enquiries = backendState.enquiries.map((e) =>
            e.reference === reference ? updated : e
          );
        }
        notify();
        return updated;
      }
    } catch {
      /* fall through to local metadata store if enquiry exists only in localStorage */
    }
  }
  const store = loadMetaStore(ADMIN_KEYS.enquiries);
  const current = store.overrides[reference] || { status: "new", notes: "" };
  const status = ["new", "quoted", "won", "lost"].includes(patch.status)
    ? patch.status
    : current.status;
  store.overrides[reference] = {
    ...current,
    ...patch,
    status,
    updatedAt: new Date().toISOString()
  };
  writeJSON(ADMIN_KEYS.enquiries, store);
  notify();
  return { reference, ...store.overrides[reference] };
}

/* ------------------------------------------------------------------ */
/* Backup / restore / reset                                            */
/* ------------------------------------------------------------------ */

export async function exportBackup() {
  return {
    app: "wovenhaat-admin-backup",
    version: VERSION,
    exportedAt: new Date().toISOString(),
    keys: {
      products: loadStore(ADMIN_KEYS.products),
      collections: loadStore(ADMIN_KEYS.collections),
      journal: loadStore(ADMIN_KEYS.journal),
      enquiries: loadMetaStore(ADMIN_KEYS.enquiries)
    }
  };
}

export async function importBackup(input) {
  let data = input;
  if (typeof input === "string") {
    try {
      data = JSON.parse(input);
    } catch {
      throw new Error("That file is not valid JSON.");
    }
  }
  if (!isObject(data)) throw new Error("Backup file is empty or unreadable.");
  if (data.app !== "wovenhaat-admin-backup") {
    throw new Error("This file is not a WovenHaat admin backup.");
  }
  if (data.version !== VERSION) {
    throw new Error(`Unsupported backup version: ${data.version}. Expected ${VERSION}.`);
  }
  if (!isObject(data.keys)) throw new Error("Backup file has no data keys.");
  const next = {
    [ADMIN_KEYS.products]: normalizeEntityStore(data.keys.products),
    [ADMIN_KEYS.collections]: normalizeEntityStore(data.keys.collections),
    [ADMIN_KEYS.journal]: normalizeEntityStore(data.keys.journal),
    [ADMIN_KEYS.enquiries]: loadMetaStoreFromObject(data.keys.enquiries)
  };
  Object.entries(next).forEach(([key, value]) => writeJSON(key, value));
  notify();
  const snap = getSnapshot();
  return {
    products: snap.admin.products.length,
    collections: snap.admin.collections.length,
    posts: snap.admin.journal.length
  };
}

function loadMetaStoreFromObject(raw) {
  if (!isObject(raw) || !isObject(raw.overrides)) return { version: VERSION, overrides: {} };
  const overrides = {};
  Object.entries(raw.overrides).forEach(([ref, value]) => {
    if (isObject(value)) overrides[ref] = value;
  });
  return { version: VERSION, overrides };
}

export async function resetToDemo() {
  if (storageAvailable()) {
    try {
      [...Object.values(ADMIN_KEYS), ...LEGACY_KEYS].forEach((key) =>
        window.localStorage.removeItem(key)
      );
    } catch {
      throw new Error("Could not reset browser storage.");
    }
  }
  notify();
  const snap = getSnapshot();
  return {
    products: snap.admin.products.length,
    collections: snap.admin.collections.length,
    posts: snap.admin.journal.length
  };
}

export const __testing = { ADMIN_KEYS, normalizeEntityStore };
