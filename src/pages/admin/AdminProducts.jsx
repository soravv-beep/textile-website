/**
 * Admin Products — list, filters, bulk actions and a full add/edit form.
 * All persistence goes through src/services/adminStore.js.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import PageMeta from "../../components/PageMeta.jsx";
import { Button, Input, Select, Textarea, Tag } from "../../components/ui/index.js";
import { ROUTES } from "../../constants/routes.js";
import { formatINR } from "../../utils/format.js";
import { useAdminData } from "../../hooks/useAdminData.js";
import {
  bulkDeleteProducts,
  bulkUpdateProducts,
  createProduct,
  duplicateProduct,
  getProduct,
  removeProduct,
  slugify,
  updateProduct
} from "../../services/adminStore.js";
import { AdminEmpty, AdminPageHeader, AdminToast, ConfirmDialog, StatusPill } from "./AdminShared.jsx";
import { focusPageHeading, useAdminToast } from "./useAdminToast.js";
import { formatBytes, isAcceptedImage, resizeImageFile } from "../../utils/imageResize.js";

const PAGE_SIZE = 8;
const LOW_STOCK = 3;
const IMAGE_SIZE_WARN = 1.5 * 1024 * 1024;
const BADGE_OPTIONS = ["Bestseller", "New", "Sale"];

const emptyProduct = () => ({
  id: null,
  name: "",
  slug: "",
  category: "",
  shortDescription: "",
  description: "",
  material: "",
  care: "",
  price: "",
  oldPrice: "",
  sizes: [{ size: "Standard", price: "" }],
  sizePrices: {},
  stock: "10",
  badges: [],
  featured: false,
  status: "published",
  seoTitle: "",
  seoDescription: "",
  images: []
});

function recordToForm(record) {
  const sizes = (record.sizes || []).map((size) => ({
    size,
    price: String(record.sizePrices?.[size] ?? record.price ?? "")
  }));
  return {
    id: record.id,
    name: record.name || "",
    slug: record.slug || "",
    category: record.category || "",
    shortDescription: record.shortDescription || "",
    description: record.description || "",
    material: record.material || "",
    care: record.care || "",
    price: String(record.price ?? ""),
    oldPrice: record.oldPrice ? String(record.oldPrice) : "",
    sizes: sizes.length ? sizes : [{ size: "Standard", price: String(record.price ?? "") }],
    sizePrices: record.sizePrices || {},
    stock: String(record.stock ?? 0),
    badges: record.badges || (record.badge ? [record.badge] : []),
    featured: !!record.featured,
    status: record.status === "draft" ? "draft" : "published",
    seoTitle: record.seoTitle || "",
    seoDescription: record.seoDescription || "",
    images: Array.isArray(record.images)
      ? record.images.map((img) => ({ url: img.url, alt: img.alt || "" }))
      : []
  };
}

function getProductIdFromPath(pathname) {
  const rest = pathname.replace(ROUTES.adminProducts, "").replace(/^\/+|\/+$/g, "");
  if (!rest || rest === "new") return rest || null;
  return rest.split("/")[0];
}

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */

function AdminProductList() {
  const navigate = useNavigate();
  const location = useLocation();
  const rawProducts = useAdminData("products");
  const rawCollections = useAdminData("collections");
  const products = useMemo(
    () => (Array.isArray(rawProducts) ? rawProducts.filter(Boolean) : []),
    [rawProducts]
  );
  const collections = useMemo(
    () => (Array.isArray(rawCollections) ? rawCollections.filter(Boolean) : []),
    [rawCollections]
  );
  const { toast, showToast, clearToast } = useAdminToast();

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
  const [stockFilter, setStockFilter] = useState("All");
  const [sortBy, setSortBy] = useState("name-asc");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const [confirm, setConfirm] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const flash = location.state?.flash;
    if (flash) {
      showToast(flash, "success");
      navigate(location.pathname, { replace: true, state: null });
      focusPageHeading();
    }
  }, [location.state, location.pathname, navigate, showToast]);

  const categoryOptions = useMemo(() => {
    const set = new Set(collections.filter((c) => c?.type === "category" && c?.name).map((c) => c.name));
    products.forEach((p) => p?.category && set.add(p.category));
    return ["All", ...Array.from(set).sort()];
  }, [collections, products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((product) => {
      const hay = `${product?.name || ""} ${product?.slug || ""} ${product?.category || ""}`.toLowerCase();
      if (q && !hay.includes(q)) return false;
      if (categoryFilter !== "All" && product?.category !== categoryFilter) return false;
      if (statusFilter !== "All" && (product?.status || "published") !== statusFilter) return false;
      const stock = Number(product?.stock) || 0;
      if (stockFilter === "low" && !(stock > 0 && stock <= LOW_STOCK)) return false;
      if (stockFilter === "out" && stock !== 0) return false;
      if (stockFilter === "in" && stock <= 0) return false;
      return true;
    });
    const sorted = [...list];
    switch (sortBy) {
      case "name-desc":
        sorted.sort((a, b) => String(b?.name || "").localeCompare(String(a?.name || "")));
        break;
      case "price-asc":
        sorted.sort((a, b) => (Number(a?.price) || 0) - (Number(b?.price) || 0));
        break;
      case "price-desc":
        sorted.sort((a, b) => (Number(b?.price) || 0) - (Number(a?.price) || 0));
        break;
      case "stock-asc":
        sorted.sort((a, b) => (Number(a?.stock) || 0) - (Number(b?.stock) || 0));
        break;
      case "updated":
        sorted.sort((a, b) => String(b?.updatedAt || "").localeCompare(String(a?.updatedAt || "")));
        break;
      default:
        sorted.sort((a, b) => String(a?.name || "").localeCompare(String(b?.name || "")));
    }
    return sorted;
  }, [products, search, categoryFilter, statusFilter, stockFilter, sortBy]);

  useEffect(() => {
    setPage(1);
  }, [search, categoryFilter, statusFilter, stockFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const allOnPageSelected = pageItems.length > 0 && pageItems.every((p) => selected.has(String(p.id)));

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev);
      const key = String(id);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleSelectPage = () => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (allOnPageSelected) {
        pageItems.forEach((p) => next.delete(String(p.id)));
      } else {
        pageItems.forEach((p) => next.add(String(p.id)));
      }
      return next;
    });
  };

  const selectedIds = Array.from(selected);

  const handleBulkStatus = async (status) => {
    setBusy(true);
    try {
      await bulkUpdateProducts(selectedIds, { status });
      showToast(`${selectedIds.length} product${selectedIds.length === 1 ? "" : "s"} marked ${status}.`);
      setSelected(new Set());
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    setBusy(true);
    try {
      if (confirm.type === "bulk") {
        await bulkDeleteProducts(confirm.ids);
        showToast(`${confirm.ids.length} product${confirm.ids.length === 1 ? "" : "s"} deleted.`);
        setSelected(new Set());
      } else {
        await removeProduct(confirm.product.id);
        showToast(`"${confirm.product.name}" was deleted.`);
        setSelected((prev) => {
          const next = new Set(prev);
          next.delete(String(confirm.product.id));
          return next;
        });
      }
      setConfirm(null);
      focusPageHeading();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (product) => {
    try {
      const copy = await duplicateProduct(product.id);
      showToast(`"${copy.name}" created as a draft.`);
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const handleToggleStatus = async (product) => {
    const next = product.status === "draft" ? "published" : "draft";
    try {
      await updateProduct(product.id, { ...product, status: next });
      showToast(`"${product.name}" ${next === "published" ? "published" : "unpublished"}.`);
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const clearFilters = () => {
    setSearch("");
    setCategoryFilter("All");
    setStatusFilter("All");
    setStockFilter("All");
    setSortBy("name-asc");
  };

  const renderActions = (product) => (
    <div className="ad-rowactions">
      <Link to={`${ROUTES.adminProducts}/${product.id}/edit`} className="ad-linkbtn">
        Edit
      </Link>
      <button type="button" className="ad-linkbtn" onClick={() => handleDuplicate(product)}>
        Duplicate
      </button>
      <button type="button" className="ad-linkbtn" onClick={() => handleToggleStatus(product)}>
        {product.status === "draft" ? "Publish" : "Unpublish"}
      </button>
      <button
        type="button"
        className="ad-linkbtn ad-linkbtn--danger"
        onClick={() => setConfirm({ type: "single", product })}
      >
        Delete
      </button>
    </div>
  );

  return (
    <>
      <PageMeta title="Products — Admin | WovenHaat" description="Manage the WovenHaat catalogue." />
      <AdminPageHeader
        title="Products"
        subtitle={`${products.length} product${products.length === 1 ? "" : "s"} in the catalogue. Changes go live on the storefront.`}
        actions={
          <Button as={Link} to={`${ROUTES.adminProducts}/new`} variant="primary" size="sm">
            Add product
          </Button>
        }
      />

      <section className="ad-panel" aria-labelledby="ad-products-list-heading">
        <h2 id="ad-products-list-heading" className="visually-hidden">
          Product list
        </h2>

        <div className="ad-toolbar" role="search">
          <div className="ad-field ad-field--grow">
            <label htmlFor="ad-prod-search" className="ad-sr-label">
              Search products
            </label>
            <input
              id="ad-prod-search"
              type="search"
              className="ad-input"
              placeholder="Search name, slug or category…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ad-field">
            <label htmlFor="ad-prod-cat" className="ad-sr-label">
              Filter by category
            </label>
            <select
              id="ad-prod-cat"
              className="ad-input ad-input--select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {categoryOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="ad-field">
            <label htmlFor="ad-prod-status" className="ad-sr-label">
              Filter by status
            </label>
            <select
              id="ad-prod-status"
              className="ad-input ad-input--select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
          <div className="ad-field">
            <label htmlFor="ad-prod-stock" className="ad-sr-label">
              Filter by stock
            </label>
            <select
              id="ad-prod-stock"
              className="ad-input ad-input--select"
              value={stockFilter}
              onChange={(e) => setStockFilter(e.target.value)}
            >
              <option value="All">All stock</option>
              <option value="in">In stock</option>
              <option value="low">Low stock (≤{LOW_STOCK})</option>
              <option value="out">Out of stock</option>
            </select>
          </div>
          <div className="ad-field">
            <label htmlFor="ad-prod-sort" className="ad-sr-label">
              Sort products
            </label>
            <select
              id="ad-prod-sort"
              className="ad-input ad-input--select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
              <option value="price-asc">Price low–high</option>
              <option value="price-desc">Price high–low</option>
              <option value="stock-asc">Stock low–high</option>
              <option value="updated">Recently updated</option>
            </select>
          </div>
        </div>

        <div className="ad-bulkbar" role="group" aria-label="Bulk actions">
          <label className="ad-check ad-check--bulk">
            <input
              type="checkbox"
              checked={allOnPageSelected}
              onChange={toggleSelectPage}
              disabled={pageItems.length === 0}
            />
            <span>Select page</span>
          </label>
          <span className="ad-bulkbar__count" aria-live="polite">
            {selectedIds.length} selected
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={!selectedIds.length || busy}
            onClick={() => handleBulkStatus("published")}
          >
            Publish
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!selectedIds.length || busy}
            onClick={() => handleBulkStatus("draft")}
          >
            Unpublish
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={!selectedIds.length || busy}
            onClick={() => setConfirm({ type: "bulk", ids: selectedIds })}
          >
            Delete selected
          </Button>
        </div>

        {filtered.length === 0 ? (
          <AdminEmpty
            title={products.length === 0 ? "No products yet" : "No products match these filters"}
            text={
              products.length === 0
                ? "Add your first product to show it on the storefront."
                : "Try a different search or clear the filters."
            }
            action={
              products.length === 0 ? (
                <Button as={Link} to={`${ROUTES.adminProducts}/new`} variant="primary" size="sm">
                  Add product
                </Button>
              ) : (
                <Button variant="outline" size="sm" onClick={clearFilters}>
                  Clear filters
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="ad-tablewrap ad-tablewrap--full">
              <table className="ad-table ad-table--manage">
                <caption className="visually-hidden">Catalogue products</caption>
                <thead>
                  <tr>
                    <th scope="col" className="ad-col-check">
                      <span className="visually-hidden">Select</span>
                    </th>
                    <th scope="col">Product</th>
                    <th scope="col">Category</th>
                    <th scope="col" className="ad-num">
                      Price
                    </th>
                    <th scope="col">Stock</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pageItems.map((product) => {
                    const stock = Number(product.stock) || 0;
                    const low = stock > 0 && stock <= LOW_STOCK;
                    return (
                      <tr key={product.id} className={low ? "is-lowstock" : stock === 0 ? "is-outstock" : ""}>
                        <td className="ad-col-check">
                          <input
                            type="checkbox"
                            checked={selected.has(String(product.id))}
                            onChange={() => toggleSelect(product.id)}
                            aria-label={`Select ${product.name}`}
                          />
                        </td>
                        <th scope="row" className="ad-ordercell">
                          <span className="ad-prodcell">
                            <img
                              src={product.images?.[0]?.url}
                              alt=""
                              className="ad-prodcell__thumb"
                              width="40"
                              height="40"
                            />
                            <span>
                              <span className="ad-prodcell__name">{product.name}</span>
                              <span className="ad-prodcell__slug">{product.slug}</span>
                            </span>
                          </span>
                        </th>
                        <td>{product.category || "—"}</td>
                        <td className="ad-num">{formatINR(product.price)}</td>
                        <td>
                          {stock === 0 ? (
                            <Tag tone="outline">Out of stock</Tag>
                          ) : low ? (
                            <Tag tone="orange">{stock} left · Low</Tag>
                          ) : (
                            <span className="ad-tabnum">{stock}</span>
                          )}
                        </td>
                        <td>
                          <StatusPill status={product.status || "published"} />
                        </td>
                        <td>{renderActions(product)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="ad-mlist ad-mlist--products-admin" aria-label="Catalogue products">
              {pageItems.map((product) => {
                const stock = Number(product.stock) || 0;
                const low = stock > 0 && stock <= LOW_STOCK;
                return (
                  <li key={product.id}>
                    <article className={`ad-mcard ad-mcard--manage${low ? " is-lowstock" : ""}`}>
                      <div className="ad-mcard__row">
                        <label className="ad-check">
                          <input
                            type="checkbox"
                            checked={selected.has(String(product.id))}
                            onChange={() => toggleSelect(product.id)}
                            aria-label={`Select ${product.name}`}
                          />
                          <img
                            src={product.images?.[0]?.url}
                            alt=""
                            className="ad-mcard__thumb"
                            width="48"
                            height="48"
                          />
                        </label>
                        <div className="ad-mcard__grow">
                          <span className="ad-mcard__title">{product.name}</span>
                          <span className="ad-mcard__meta">
                            {product.category} · {formatINR(product.price)}
                          </span>
                          <span className="ad-mcard__tags">
                            <StatusPill status={product.status || "published"} />
                            {stock === 0 ? (
                              <Tag tone="outline">Out of stock</Tag>
                            ) : low ? (
                              <Tag tone="orange">{stock} left · Low</Tag>
                            ) : (
                              <Tag tone="outline">{stock} in stock</Tag>
                            )}
                          </span>
                        </div>
                      </div>
                      {renderActions(product)}
                    </article>
                  </li>
                );
              })}
            </ul>

            <div className="ad-pager">
              <span className="ad-pager__info">
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of{" "}
                {filtered.length}
              </span>
              <div className="ad-pager__btns">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <span className="ad-pager__page">
                  Page {safePage} of {totalPages}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          </>
        )}
      </section>

      <ConfirmDialog
        open={!!confirm}
        title={confirm?.type === "bulk" ? "Delete selected products?" : "Delete product?"}
        message={
          confirm?.type === "bulk"
            ? `This will remove ${confirm?.ids.length || 0} product${confirm?.ids.length === 1 ? "" : "s"} from the admin list and the storefront. Saved carts and orders keep their item snapshots.`
            : confirm?.product
              ? `Delete "${confirm.product.name}"? It will disappear from the storefront, search and collections. Orders, carts and wishlists keep their saved snapshot.`
              : ""
        }
        confirmLabel={confirm?.type === "bulk" ? "Delete selected" : "Delete product"}
        busy={busy}
        onConfirm={handleConfirm}
        onCancel={() => {
          if (!busy) setConfirm(null);
        }}
      />
      <AdminToast toast={toast} onClose={clearToast} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Form                                                                */
/* ------------------------------------------------------------------ */

function AdminProductForm({ productId }) {
  const isNew = productId === "new";
  const navigate = useNavigate();
  const products = useAdminData("products");
  const collections = useAdminData("collections");
  const { toast, showToast, clearToast } = useAdminToast();

  const [form, setForm] = useState(emptyProduct);
  const [initial, setInitial] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [imageBusy, setImageBusy] = useState(false);
  const [pathInput, setPathInput] = useState("");
  const [discardOpen, setDiscardOpen] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    let active = true;
    if (isNew) {
      const base = emptyProduct();
      setForm(base);
      setInitial(JSON.stringify(base));
      setLoading(false);
      return undefined;
    }
    (async () => {
      try {
        const record = await getProduct(productId);
        if (!active) return;
        if (!record) {
          showToast("That product no longer exists.", "error");
          navigate(ROUTES.adminProducts, { replace: true });
          return;
        }
        const next = recordToForm(record);
        setForm(next);
        setInitial(JSON.stringify(next));
        setLoading(false);
      } catch (error) {
        if (active) {
          showToast(error.message, "error");
          setLoading(false);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [isNew, productId, navigate, showToast]);

  const dirty = initial !== null && JSON.stringify(form) !== initial;

  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (event) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  const categoryOptions = useMemo(() => {
    const set = new Set(
      collections.filter((c) => c.type === "category" && c.status !== "draft").map((c) => c.name)
    );
    products.forEach((p) => p.category && set.add(p.category));
    return Array.from(set).sort();
  }, [collections, products]);

  const setField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "name" && !slugTouched) next.slug = slugify(value);
      return next;
    });
    setErrors((prev) => ({ ...prev, [key]: undefined, images: key === "images" ? undefined : prev.images }));
  };

  const setSizeRow = (index, key, value) => {
    setForm((prev) => {
      const sizes = prev.sizes.map((row, i) => (i === index ? { ...row, [key]: value } : row));
      return { ...prev, sizes };
    });
    setErrors((prev) => ({ ...prev, sizes: undefined }));
  };

  const addSizeRow = () => {
    setForm((prev) => ({ ...prev, sizes: [...prev.sizes, { size: "", price: "" }] }));
  };

  const removeSizeRow = (index) => {
    setForm((prev) => ({
      ...prev,
      sizes: prev.sizes.length > 1 ? prev.sizes.filter((_, i) => i !== index) : prev.sizes
    }));
  };

  const toggleBadge = (badge) => {
    setForm((prev) => ({
      ...prev,
      badges: prev.badges.includes(badge)
        ? prev.badges.filter((b) => b !== badge)
        : [...prev.badges, badge]
    }));
  };

  const addImageUrl = () => {
    const url = pathInput.trim();
    if (!url) return;
    setForm((prev) => ({ ...prev, images: [...prev.images, { url, alt: "" }] }));
    setPathInput("");
    setErrors((prev) => ({ ...prev, images: undefined }));
  };

  const handleFiles = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length) return;
    setImageBusy(true);
    try {
      const added = [];
      for (const file of files) {
        if (!isAcceptedImage(file)) {
          showToast(`${file.name} is not a supported image type.`, "error");
          continue;
        }
        const resized = await resizeImageFile(file);
        added.push({ url: resized.url, alt: "", bytes: resized.bytes });
      }
      if (added.length) {
        setForm((prev) => ({ ...prev, images: [...prev.images, ...added] }));
        setErrors((prev) => ({ ...prev, images: undefined }));
        showToast(`${added.length} image${added.length === 1 ? "" : "s"} added and resized.`);
      }
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setImageBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const setImageAlt = (index, value) => {
    setForm((prev) => ({
      ...prev,
      images: prev.images.map((img, i) => (i === index ? { ...img, alt: value } : img))
    }));
    setErrors((prev) => ({ ...prev, images: undefined, [`img-alt-${index}`]: undefined }));
  };

  const moveImage = (index, direction) => {
    setForm((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.images.length) return prev;
      const images = [...prev.images];
      [images[index], images[target]] = [images[target], images[index]];
      return { ...prev, images };
    });
  };

  const setMainImage = (index) => {
    setForm((prev) => {
      if (index === 0) return prev;
      const images = [...prev.images];
      const [picked] = images.splice(index, 1);
      images.unshift(picked);
      return { ...prev, images };
    });
  };

  const removeImage = (index) => {
    setForm((prev) => ({ ...prev, images: prev.images.filter((_, i) => i !== index) }));
  };

  const totalImageBytes = useMemo(
    () =>
      form.images.reduce(
        (sum, img) => sum + (img.bytes || Math.round(((img.url?.length || 0) * 3) / 4)),
        0
      ),
    [form.images]
  );

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next["ad-p-name"] = "Product name is required.";
    const slug = slugify(form.slug || form.name);
    if (!slug) next["ad-p-slug"] = "Slug is required.";
    else if (
      products.some((p) => p.slug === slug && String(p.id) !== String(form.id))
    ) {
      next["ad-p-slug"] = "This slug is already in use. Choose another one.";
    }
    if (!form.category.trim()) next["ad-p-category"] = "Choose a category.";
    if (!form.description.trim()) next["ad-p-desc"] = "A full description is required.";
    const sizes = form.sizes.map((row, i) => ({ ...row, size: row.size.trim(), index: i }));
    if (!sizes.length) next["ad-p-sizes"] = "Add at least one size.";
    const seen = new Set();
    sizes.forEach((row) => {
      const price = Number(row.price);
      const key = `ad-p-size-${row.index}-size`;
      if (!row.size) next[key] = "Size label is required.";
      else if (seen.has(row.size.toLowerCase())) next[key] = "Size labels must be unique.";
      else seen.add(row.size.toLowerCase());
      const priceKey = `ad-p-size-${row.index}-price`;
      if (row.price === "" || !Number.isFinite(price) || price <= 0) {
        next[priceKey] = "Enter a price greater than 0.";
      }
    });
    const firstPrice = Number(sizes[0]?.price);
    if (sizes[0]?.price !== "" && (!Number.isFinite(firstPrice) || firstPrice <= 0)) {
      next["ad-p-size-0-price"] = "Enter a price greater than 0.";
    }
    if (form.oldPrice !== "") {
      const old = Number(form.oldPrice);
      if (!Number.isFinite(old) || old <= 0) next["ad-p-oldprice"] = "Old price must be a number above 0.";
      else if (Number.isFinite(firstPrice) && old <= firstPrice) {
        next["ad-p-oldprice"] = "Old price must be higher than the current price.";
      }
    }
    if (form.stock === "" || !Number.isInteger(Number(form.stock)) || Number(form.stock) < 0) {
      next["ad-p-stock"] = "Stock must be a whole number, 0 or more.";
    }
    if (form.images.length === 0) next["ad-p-images"] = "Add at least one image.";
    form.images.forEach((img, i) => {
      if (!img.alt.trim()) next[`ad-p-img-alt-${i}`] = "Alt text is required for every image.";
    });
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    const keys = Object.keys(nextErrors);
    if (keys.length) {
      const first = keys.sort((a, b) => {
        const order = (k) => {
          if (k === "ad-p-name") return 0;
          if (k === "ad-p-slug") return 1;
          if (k === "ad-p-category") return 2;
          if (k === "ad-p-desc") return 3;
          if (k.startsWith("ad-p-size")) return 4;
          if (k === "ad-p-oldprice") return 5;
          if (k === "ad-p-stock") return 6;
          return 7;
        };
        return order(a) - order(b);
      })[0];
      const el = document.getElementById(first);
      if (el) {
        el.focus();
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      } else {
        document.getElementById("ad-p-images")?.scrollIntoView({ block: "center" });
      }
      showToast(`${keys.length} field${keys.length === 1 ? "" : "s"} need attention.`, "error");
      return;
    }
    const sizes = form.sizes.map((row) => row.size.trim());
    const sizePrices = {};
    form.sizes.forEach((row) => {
      sizePrices[row.size.trim()] = Math.round(Number(row.price));
    });
    const payload = {
      name: form.name.trim(),
      slug: slugify(form.slug || form.name),
      category: form.category.trim(),
      shortDescription: form.shortDescription.trim() || form.description.trim(),
      description: form.description.trim(),
      material: form.material.trim(),
      care: form.care.trim(),
      price: sizePrices[sizes[0]],
      oldPrice: form.oldPrice === "" ? null : Math.round(Number(form.oldPrice)),
      sizes,
      sizePrices,
      stock: Number(form.stock),
      badges: form.badges,
      badge: form.badges[0] || "",
      featured: form.featured,
      status: form.status,
      seoTitle: form.seoTitle.trim(),
      seoDescription: form.seoDescription.trim(),
      images: form.images.map((img, i) => ({ url: img.url, alt: img.alt.trim(), isMain: i === 0 }))
    };
    setSubmitting(true);
    try {
      if (isNew) await createProduct(payload);
      else await updateProduct(form.id, payload);
      navigate(ROUTES.adminProducts, {
        state: { flash: isNew ? "Product created." : "Product saved." }
      });
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const requestCancel = () => {
    if (dirty) setDiscardOpen(true);
    else navigate(ROUTES.adminProducts);
  };

  if (loading) {
    return (
      <>
        <AdminPageHeader title="Edit product" subtitle="Loading product…" />
        <div className="ad-panel" role="status" aria-live="polite">
          <span className="visually-hidden">Loading product…</span>
          <span className="ad-skel__line ad-skel__line--lg" />
          <span className="ad-skel__line ad-skel__line--md" />
        </div>
      </>
    );
  }

  return (
    <>
      <PageMeta
        title={`${isNew ? "New product" : "Edit product"} — Admin | WovenHaat`}
        description="Add or edit a WovenHaat product."
      />
      <AdminPageHeader
        title={isNew ? "New product" : "Edit product"}
        subtitle={isNew ? "Add a product to the catalogue." : `Editing "${form.name}".`}
        actions={
          <Button variant="outline" size="sm" onClick={requestCancel}>
            Back to products
          </Button>
        }
      />

      <form className="ad-form" onSubmit={handleSubmit} noValidate>
        <div id="ad-p-images" className="ad-form__error" role="alert" tabIndex={-1}>
          {errors.images || errors["ad-p-images"] || ""}
        </div>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-p-basics">
          <h2 id="ad-p-basics" className="ad-panel__title">
            Basics
          </h2>
          <div className="ad-form__grid">
            <Input
              id="ad-p-name"
              label="Product name"
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              error={errors["ad-p-name"]}
              required
            />
            <Input
              id="ad-p-slug"
              label="Slug"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setField("slug", e.target.value);
              }}
              error={errors["ad-p-slug"]}
              hint="Used in the product URL. Must be unique."
              required
            />
            <Select
              id="ad-p-category"
              label="Category"
              value={form.category}
              onChange={(e) => setField("category", e.target.value)}
              error={errors["ad-p-category"]}
              placeholder="Choose a category"
              options={categoryOptions}
              required
            />
            <Input
              id="ad-p-material"
              label="Materials"
              value={form.material}
              onChange={(e) => setField("material", e.target.value)}
              placeholder="e.g. Cotton, wool"
              optional
            />
            <Textarea
              id="ad-p-shortdesc"
              label="Short description"
              rows={2}
              value={form.shortDescription}
              onChange={(e) => setField("shortDescription", e.target.value)}
              optional
            />
            <Textarea
              id="ad-p-desc"
              label="Full description"
              rows={4}
              value={form.description}
              onChange={(e) => setField("description", e.target.value)}
              error={errors["ad-p-desc"]}
              required
            />
            <Textarea
              id="ad-p-care"
              label="Care instructions"
              rows={3}
              value={form.care}
              onChange={(e) => setField("care", e.target.value)}
              optional
            />
          </div>
        </section>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-p-pricing">
          <h2 id="ad-p-pricing" className="ad-panel__title">
            Pricing, sizes &amp; stock
          </h2>
          <p className="ad-form__hint">
            Each size has its own price, the same shape as <code>sizePrices.js</code>. The first size sets the base
            price shown on cards. Preview: <strong>{formatINR(form.sizes[0]?.price || 0)}</strong>
            {form.oldPrice !== "" && Number(form.oldPrice) > 0 ? (
              <>
                {" "}
                <s>{formatINR(form.oldPrice)}</s>
              </>
            ) : null}
          </p>
          <div id="ad-p-sizes" className="ad-sizelist" role="group" aria-labelledby="ad-p-sizes-label">
            <span id="ad-p-sizes-label" className="field__label">
              Sizes and price (INR)
            </span>
            {errors.sizes && (
              <p className="field__error" role="alert">
                {errors.sizes}
              </p>
            )}
            {form.sizes.map((row, index) => {
              const sizeErr = errors[`ad-p-size-${index}-size`];
              const priceErr = errors[`ad-p-size-${index}-price`];
              return (
                <div key={index} className="ad-sizerow">
                  <div className="ad-field ad-field--grow">
                    <label htmlFor={`ad-p-size-${index}-size`} className="ad-sr-label">
                      Size label {index + 1}
                    </label>
                    <input
                      id={`ad-p-size-${index}-size`}
                      className={`ad-input${sizeErr ? " is-invalid" : ""}`}
                      value={row.size}
                      onChange={(e) => setSizeRow(index, "size", e.target.value)}
                      aria-invalid={sizeErr ? "true" : undefined}
                      aria-describedby={sizeErr ? `ad-p-size-${index}-size-err` : undefined}
                      placeholder="e.g. 120 × 180 cm"
                    />
                    {sizeErr && (
                      <p id={`ad-p-size-${index}-size-err`} className="field__error" role="alert">
                        {sizeErr}
                      </p>
                    )}
                  </div>
                  <div className="ad-field ad-field--price">
                    <label htmlFor={`ad-p-size-${index}-price`} className="ad-sr-label">
                      Price for size {index + 1}
                    </label>
                    <input
                      id={`ad-p-size-${index}-price`}
                      type="number"
                      min="0"
                      step="1"
                      className={`ad-input${priceErr ? " is-invalid" : ""}`}
                      value={row.price}
                      onChange={(e) => setSizeRow(index, "price", e.target.value)}
                      aria-invalid={priceErr ? "true" : undefined}
                      aria-describedby={priceErr ? `ad-p-size-${index}-price-err` : undefined}
                      placeholder="Price"
                    />
                    {priceErr && (
                      <p id={`ad-p-size-${index}-price-err`} className="field__error" role="alert">
                        {priceErr}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    className="ad-iconbtn"
                    onClick={() => removeSizeRow(index)}
                    disabled={form.sizes.length <= 1}
                    aria-label={`Remove size row ${index + 1}`}
                  >
                    Remove
                  </button>
                </div>
              );
            })}
            <div>
              <Button type="button" variant="outline" size="sm" onClick={addSizeRow}>
                Add size
              </Button>
            </div>
          </div>

          <div className="ad-form__grid ad-form__grid--3">
            <Input
              id="ad-p-price"
              label="Base price (INR)"
              type="number"
              min="0"
              value={form.price}
              onChange={(e) => {
                setField("price", e.target.value);
                setSizeRow(0, "price", e.target.value);
              }}
              error={errors["ad-p-price"]}
              hint="Mirrors the first size price."
              required
            />
            <Input
              id="ad-p-oldprice"
              label="Old price (INR)"
              type="number"
              min="0"
              value={form.oldPrice}
              onChange={(e) => setField("oldPrice", e.target.value)}
              error={errors["ad-p-oldprice"]}
              optional
            />
            <Input
              id="ad-p-stock"
              label="Stock quantity"
              type="number"
              min="0"
              step="1"
              value={form.stock}
              onChange={(e) => setField("stock", e.target.value)}
              error={errors["ad-p-stock"]}
              required
            />
          </div>
        </section>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-p-flags">
          <h2 id="ad-p-flags" className="ad-panel__title">
            Badges &amp; visibility
          </h2>
          <div className="ad-form__grid">
            <fieldset className="ad-fieldset">
              <legend className="field__label">Badges</legend>
              <div className="ad-checkrow">
                {BADGE_OPTIONS.map((badge) => (
                  <label key={badge} className="ad-check">
                    <input
                      type="checkbox"
                      checked={form.badges.includes(badge)}
                      onChange={() => toggleBadge(badge)}
                    />
                    <span>{badge}</span>
                  </label>
                ))}
              </div>
              <p className="field__hint">The first selected badge is shown on the product card.</p>
            </fieldset>
            <div className="ad-fieldset">
              <span className="field__label">Flags</span>
              <div className="ad-checkrow">
                <label className="ad-check">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setField("featured", e.target.checked)}
                  />
                  <span>Featured</span>
                </label>
              </div>
            </div>
            <Select
              id="ad-p-status"
              label="Publish state"
              value={form.status}
              onChange={(e) => setField("status", e.target.value)}
              options={[
                { value: "published", label: "Published" },
                { value: "draft", label: "Draft — hidden from storefront" }
              ]}
            />
          </div>
        </section>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-p-images-heading">
          <h2 id="ad-p-images-heading" className="ad-panel__title">
            Images
          </h2>
          <p className="ad-form__hint">
            Upload files (resized to a 1200px long side, saved as JPEG data URLs) or add a path from{" "}
            <code>/public</code>. Total stored size: <strong>{formatBytes(totalImageBytes)}</strong>.
          </p>
          {totalImageBytes > IMAGE_SIZE_WARN && (
            <p className="ad-warn" role="alert">
              Images are large ({formatBytes(totalImageBytes)}). Browser storage is limited (about 5 MB); remove or
              compress images before saving.
            </p>
          )}

          <div className="ad-imgadd">
            <label className="ad-imgadd__label" htmlFor="ad-p-files">
              Upload images
            </label>
            <input
              ref={fileRef}
              id="ad-p-files"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
              multiple
              onChange={(e) => handleFiles(e.target.files)}
              disabled={imageBusy}
              className="ad-file"
            />
            <span className="ad-imgadd__sep">or</span>
            <label className="ad-sr-label" htmlFor="ad-p-imgpath">
              Image path or URL
            </label>
            <input
              id="ad-p-imgpath"
              className="ad-input ad-field--grow"
              value={pathInput}
              onChange={(e) => setPathInput(e.target.value)}
              placeholder="/product-images-v2/example.webp"
            />
            <Button type="button" variant="outline" size="sm" onClick={addImageUrl} disabled={!pathInput.trim()}>
              Add path
            </Button>
            {imageBusy && (
              <span className="ad-status" role="status" aria-live="polite">
                Resizing images…
              </span>
            )}
          </div>

          {errors.images && (
            <p className="field__error" role="alert">
              {errors.images}
            </p>
          )}

          {form.images.length === 0 ? (
            <AdminEmpty title="No images yet" text="Upload a file or add a path from /public." />
          ) : (
            <ul className="ad-imglist">
              {form.images.map((img, index) => {
                const altErr = errors[`ad-p-img-alt-${index}`];
                return (
                  <li key={`${img.url.slice(0, 40)}-${index}`} className="ad-imgcard">
                    <div className="ad-imgcard__preview">
                      <img src={img.url} alt={img.alt || "Product preview"} />
                      {index === 0 && <Tag tone="tan">Main image</Tag>}
                    </div>
                    <div className="ad-imgcard__fields">
                      <label htmlFor={`ad-p-img-alt-${index}`} className="field__label">
                        Alt text {index + 1}
                      </label>
                      <input
                        id={`ad-p-img-alt-${index}`}
                        className={`ad-input${altErr ? " is-invalid" : ""}`}
                        value={img.alt}
                        onChange={(e) => setImageAlt(index, e.target.value)}
                        aria-invalid={altErr ? "true" : undefined}
                        aria-describedby={altErr ? `ad-p-img-alt-${index}-err` : undefined}
                        placeholder="Describe the image"
                      />
                      {altErr && (
                        <p id={`ad-p-img-alt-${index}-err`} className="field__error" role="alert">
                          {altErr}
                        </p>
                      )}
                      <div className="ad-imgcard__actions">
                        <button
                          type="button"
                          className="ad-linkbtn"
                          onClick={() => setMainImage(index)}
                          disabled={index === 0}
                        >
                          Set as main
                        </button>
                        <button
                          type="button"
                          className="ad-linkbtn"
                          onClick={() => moveImage(index, -1)}
                          disabled={index === 0}
                          aria-label={`Move image ${index + 1} up`}
                        >
                          ↑ Up
                        </button>
                        <button
                          type="button"
                          className="ad-linkbtn"
                          onClick={() => moveImage(index, 1)}
                          disabled={index === form.images.length - 1}
                          aria-label={`Move image ${index + 1} down`}
                        >
                          ↓ Down
                        </button>
                        <button
                          type="button"
                          className="ad-linkbtn ad-linkbtn--danger"
                          onClick={() => removeImage(index)}
                          aria-label={`Remove image ${index + 1}`}
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-p-seo">
          <h2 id="ad-p-seo" className="ad-panel__title">
            Search engine listing
          </h2>
          <div className="ad-form__grid">
            <Input
              id="ad-p-seotitle"
              label="SEO title"
              value={form.seoTitle}
              onChange={(e) => setField("seoTitle", e.target.value)}
              hint={`${form.seoTitle.length}/60 characters`}
              optional
            />
            <Textarea
              id="ad-p-seodesc"
              label="SEO description"
              rows={3}
              value={form.seoDescription}
              onChange={(e) => setField("seoDescription", e.target.value)}
              hint={`${form.seoDescription.length}/160 characters`}
              optional
            />
          </div>
        </section>

        <div className="ad-formbar">
          <Button variant="outline" onClick={requestCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            {isNew ? "Create product" : "Save changes"}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={discardOpen}
        title="Discard unsaved changes?"
        message="Your edits to this product will be lost."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onCancel={() => setDiscardOpen(false)}
        onConfirm={() => {
          setDiscardOpen(false);
          navigate(ROUTES.adminProducts);
        }}
      />
      <AdminToast toast={toast} onClose={clearToast} />
    </>
  );
}

export default function AdminProducts() {
  const { pathname } = useLocation();
  const productId = getProductIdFromPath(pathname);
  if (productId) return <AdminProductForm productId={productId} />;
  return <AdminProductList />;
}
