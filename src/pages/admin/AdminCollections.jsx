/**
 * Admin Collections — categories, seasonal and themed collections.
 * Uses src/services/adminStore.js so changes appear on /collections and Home.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import PageMeta from "../../components/PageMeta.jsx";
import { Button, Input, Select, Textarea, Tag } from "../../components/ui/index.js";
import { ROUTES } from "../../constants/routes.js";
import { formatINR } from "../../utils/format.js";
import { useAdminData } from "../../hooks/useAdminData.js";
import {
  createCollection,
  duplicateCollection,
  getCollection,
  removeCollection,
  slugify,
  updateCollection
} from "../../services/adminStore.js";
import { AdminEmpty, AdminPageHeader, AdminToast, ConfirmDialog, StatusPill } from "./AdminShared.jsx";
import { focusPageHeading, useAdminToast } from "./useAdminToast.js";
import { isAcceptedImage, resizeImageFile } from "../../utils/imageResize.js";

const TYPE_OPTIONS = [
  { value: "category", label: "Category (Shop by Category + Home tiles)" },
  { value: "themed", label: "Themed collection" },
  { value: "seasonal", label: "Seasonal collection" }
];

const TYPE_LABELS = { category: "Category", themed: "Themed", seasonal: "Seasonal" };

const emptyCollection = () => ({
  id: null,
  name: "",
  slug: "",
  description: "",
  banner: "",
  type: "themed",
  productIds: [],
  order: "0",
  status: "published"
});

function recordToForm(record) {
  return {
    id: record.id,
    name: record.name || "",
    slug: record.slug || "",
    description: record.description || "",
    banner: record.banner || "",
    type: record.type || "themed",
    productIds: Array.isArray(record.productIds) ? record.productIds : [],
    order: String(record.order ?? 0),
    status: record.status === "draft" ? "draft" : "published"
  };
}

function getCollectionIdFromPath(pathname) {
  const rest = pathname.replace(ROUTES.adminCollections, "").replace(/^\/+|\/+$/g, "");
  if (!rest || rest === "new") return rest || null;
  return rest.split("/")[0];
}

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */

function AdminCollectionList() {
  const navigate = useNavigate();
  const location = useLocation();
  const rawCollections = useAdminData("collections");
  const collections = useMemo(
    () => (Array.isArray(rawCollections) ? rawCollections.filter(Boolean) : []),
    [rawCollections]
  );
  const { toast, showToast, clearToast } = useAdminToast();
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const flash = location.state?.flash;
    if (flash) {
      showToast(flash, "success");
      navigate(location.pathname, { replace: true, state: null });
      focusPageHeading();
    }
  }, [location.state, location.pathname, navigate, showToast]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return collections
      .filter((c) => {
        if (typeFilter !== "All" && c?.type !== typeFilter) return false;
        if (q && !`${c?.name || ""} ${c?.slug || ""} ${c?.description || ""}`.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => (Number(a?.order) || 0) - (Number(b?.order) || 0));
  }, [collections, search, typeFilter]);

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await removeCollection(confirmDelete.id);
      showToast(`"${confirmDelete.name}" was deleted.`);
      setConfirmDelete(null);
      focusPageHeading();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (collection) => {
    try {
      const copy = await duplicateCollection(collection.id);
      showToast(`"${copy.name}" created as a draft.`);
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const rowActions = (collection) => (
    <div className="ad-rowactions">
      <Link to={`${ROUTES.adminCollections}/${collection.id}/edit`} className="ad-linkbtn">
        Edit
      </Link>
      <button type="button" className="ad-linkbtn" onClick={() => handleDuplicate(collection)}>
        Duplicate
      </button>
      <button
        type="button"
        className="ad-linkbtn ad-linkbtn--danger"
        onClick={() => setConfirmDelete(collection)}
      >
        Delete
      </button>
    </div>
  );

  return (
    <>
      <PageMeta title="Collections — Admin | WovenHaat" description="Manage categories and collections." />
      <AdminPageHeader
        title="Collections"
        subtitle={`${collections.length} collection${collections.length === 1 ? "" : "s"} across categories, themed and seasonal edits.`}
        actions={
          <Button as={Link} to={`${ROUTES.adminCollections}/new`} variant="primary" size="sm">
            New collection
          </Button>
        }
      />

      <section className="ad-panel" aria-labelledby="ad-col-list-heading">
        <h2 id="ad-col-list-heading" className="visually-hidden">
          Collection list
        </h2>
        <div className="ad-toolbar" role="search">
          <div className="ad-field ad-field--grow">
            <label htmlFor="ad-col-search" className="ad-sr-label">
              Search collections
            </label>
            <input
              id="ad-col-search"
              type="search"
              className="ad-input"
              placeholder="Search name, slug or description…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ad-field">
            <label htmlFor="ad-col-type" className="ad-sr-label">
              Filter by type
            </label>
            <select
              id="ad-col-type"
              className="ad-input ad-input--select"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              <option value="All">All types</option>
              <option value="category">Category</option>
              <option value="themed">Themed</option>
              <option value="seasonal">Seasonal</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <AdminEmpty
            title={collections.length === 0 ? "No collections yet" : "No collections match"}
            text={
              collections.length === 0
                ? "Create a category or seasonal edit to group products."
                : "Try a different search or type."
            }
            action={
              collections.length === 0 ? (
                <Button as={Link} to={`${ROUTES.adminCollections}/new`} variant="primary" size="sm">
                  New collection
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setTypeFilter("All");
                  }}
                >
                  Clear filters
                </Button>
              )
            }
          />
        ) : (
          <>
            <div className="ad-tablewrap ad-tablewrap--full">
              <table className="ad-table ad-table--manage">
                <caption className="visually-hidden">Collections</caption>
                <thead>
                  <tr>
                    <th scope="col">Collection</th>
                    <th scope="col">Type</th>
                    <th scope="col">Products</th>
                    <th scope="col" className="ad-num">
                      Order
                    </th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((collection) => (
                    <tr key={collection.id}>
                      <th scope="row" className="ad-ordercell">
                        <span className="ad-prodcell">
                          <img
                            src={collection.banner || collection.homeImage}
                            alt=""
                            className="ad-prodcell__thumb"
                            width="40"
                            height="40"
                          />
                          <span>
                            <span className="ad-prodcell__name">{collection.name}</span>
                            <span className="ad-prodcell__slug">{collection.slug}</span>
                          </span>
                        </span>
                      </th>
                      <td>{TYPE_LABELS[collection.type] || collection.type}</td>
                      <td>
                        {collection.productIds?.length
                          ? `${collection.productIds.length} assigned`
                          : "By category match"}
                      </td>
                      <td className="ad-num">{Number(collection.order) || 0}</td>
                      <td>
                        <StatusPill status={collection.status || "published"} />
                      </td>
                      <td>{rowActions(collection)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="ad-mlist ad-mlist--products-admin" aria-label="Collections">
              {filtered.map((collection) => (
                <li key={collection.id}>
                  <article className="ad-mcard ad-mcard--manage">
                    <div className="ad-mcard__row">
                      <img
                        src={collection.banner || collection.homeImage}
                        alt=""
                        className="ad-mcard__thumb"
                        width="48"
                        height="48"
                      />
                      <div className="ad-mcard__grow">
                        <span className="ad-mcard__title">{collection.name}</span>
                        <span className="ad-mcard__meta">
                          {TYPE_LABELS[collection.type]} · Order {Number(collection.order) || 0} ·{" "}
                          {collection.productIds?.length
                            ? `${collection.productIds.length} assigned`
                            : "By category match"}
                        </span>
                        <span className="ad-mcard__tags">
                          <StatusPill status={collection.status || "published"} />
                        </span>
                      </div>
                    </div>
                    {rowActions(collection)}
                  </article>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete collection?"
        message={
          confirmDelete
            ? `Delete "${confirmDelete.name}"? It will disappear from /collections${confirmDelete.type === "category" ? " and the Home category tiles" : ""}. Products stay in the catalogue.`
            : ""
        }
        confirmLabel="Delete collection"
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => {
          if (!busy) setConfirmDelete(null);
        }}
      />
      <AdminToast toast={toast} onClose={clearToast} />
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Form                                                                */
/* ------------------------------------------------------------------ */

function AdminCollectionForm({ collectionId }) {
  const isNew = collectionId === "new";
  const navigate = useNavigate();
  const collections = useAdminData("collections");
  const products = useAdminData("products");
  const { toast, showToast, clearToast } = useAdminToast();

  const [form, setForm] = useState(emptyCollection);
  const [initial, setInitial] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [productSearch, setProductSearch] = useState("");
  const [bannerBusy, setBannerBusy] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const fileRef = useRef(null);

  useEffect(() => {
    let active = true;
    if (isNew) {
      const base = { ...emptyCollection(), order: String(collections.length + 1) };
      setForm(base);
      setInitial(JSON.stringify(base));
      setLoading(false);
      return undefined;
    }
    (async () => {
      try {
        const record = await getCollection(collectionId);
        if (!active) return;
        if (!record) {
          showToast("That collection no longer exists.", "error");
          navigate(ROUTES.adminCollections, { replace: true });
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
  }, [collectionId, isNew, navigate, showToast]);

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

  const setField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "name" && !slugTouched) next.slug = slugify(value);
      return next;
    });
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const toggleProduct = (id) => {
    setForm((prev) => {
      const key = String(id);
      const has = prev.productIds.some((x) => String(x) === key);
      return {
        ...prev,
        productIds: has
          ? prev.productIds.filter((x) => String(x) !== key)
          : [...prev.productIds, id]
      };
    });
  };

  const productChoices = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products
      .filter((p) => !q || `${p.name} ${p.category} ${p.slug}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, productSearch]);

  const handleBannerFile = async (file) => {
    if (!file) return;
    if (!isAcceptedImage(file)) {
      showToast("Choose a JPG, PNG, WebP, GIF or AVIF image.", "error");
      return;
    }
    setBannerBusy(true);
    try {
      const resized = await resizeImageFile(file, 1400);
      setField("banner", resized.url);
      showToast("Banner image resized and added.");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setBannerBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next["ad-c-name"] = "Name is required.";
    const slug = slugify(form.slug || form.name);
    if (!slug) next["ad-c-slug"] = "Slug is required.";
    else if (collections.some((c) => c.slug === slug && String(c.id) !== String(form.id))) {
      next["ad-c-slug"] = "This slug is already in use. Choose another one.";
    }
    if (form.order === "" || !Number.isInteger(Number(form.order)) || Number(form.order) < 0) {
      next["ad-c-order"] = "Display order must be a whole number, 0 or more.";
    }
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    const keys = Object.keys(nextErrors);
    if (keys.length) {
      const el = document.getElementById(keys[0]);
      if (el) el.focus();
      showToast(`${keys.length} field${keys.length === 1 ? "" : "s"} need attention.`, "error");
      return;
    }
    const payload = {
      name: form.name.trim(),
      slug: slugify(form.slug || form.name),
      description: form.description.trim(),
      banner: form.banner.trim(),
      type: form.type,
      productIds: form.productIds,
      order: Number(form.order),
      status: form.status
    };
    setSubmitting(true);
    try {
      if (isNew) await createCollection(payload);
      else await updateCollection(form.id, payload);
      navigate(ROUTES.adminCollections, {
        state: { flash: isNew ? "Collection created." : "Collection saved." }
      });
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const requestCancel = () => {
    if (dirty) setDiscardOpen(true);
    else navigate(ROUTES.adminCollections);
  };

  if (loading) {
    return (
      <>
        <AdminPageHeader title="Edit collection" subtitle="Loading collection…" />
        <div className="ad-panel" role="status" aria-live="polite">
          <span className="visually-hidden">Loading collection…</span>
          <span className="ad-skel__line ad-skel__line--lg" />
        </div>
      </>
    );
  }

  return (
    <>
      <PageMeta
        title={`${isNew ? "New collection" : "Edit collection"} — Admin | WovenHaat`}
        description="Create or edit a collection."
      />
      <AdminPageHeader
        title={isNew ? "New collection" : "Edit collection"}
        subtitle={isNew ? "Add a category, themed or seasonal collection." : `Editing "${form.name}".`}
        actions={
          <Button variant="outline" size="sm" onClick={requestCancel}>
            Back to collections
          </Button>
        }
      />

      <form className="ad-form" onSubmit={handleSubmit} noValidate>
        <section className="ad-panel ad-form__section" aria-labelledby="ad-c-basics">
          <h2 id="ad-c-basics" className="ad-panel__title">
            Details
          </h2>
          <div className="ad-form__grid">
            <Input
              id="ad-c-name"
              label="Name"
              value={form.name}
              onChange={(e) => setField("name", e.target.value)}
              error={errors["ad-c-name"]}
              required
            />
            <Input
              id="ad-c-slug"
              label="Slug"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setField("slug", e.target.value);
              }}
              error={errors["ad-c-slug"]}
              hint="Used in the /collections/:slug URL. Must be unique."
              required
            />
            <Select
              id="ad-c-type"
              label="Type"
              value={form.type}
              onChange={(e) => setField("type", e.target.value)}
              options={TYPE_OPTIONS}
            />
            <Input
              id="ad-c-order"
              label="Display order"
              type="number"
              min="0"
              step="1"
              value={form.order}
              onChange={(e) => setField("order", e.target.value)}
              error={errors["ad-c-order"]}
              hint="Lower numbers appear first."
              required
            />
            <Textarea
              id="ad-c-desc"
              label="Description"
              rows={3}
              value={form.description}
              onChange={(e) => setField("description", e.target.value)}
              optional
            />
            <Select
              id="ad-c-status"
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

        <section className="ad-panel ad-form__section" aria-labelledby="ad-c-banner">
          <h2 id="ad-c-banner" className="ad-panel__title">
            Banner image
          </h2>
          <div className="ad-banner">
            {form.banner ? (
              <img src={form.banner} alt="Collection banner preview" className="ad-banner__preview" />
            ) : (
              <div className="ad-banner__empty">No banner selected</div>
            )}
            <div className="ad-banner__controls">
              <label htmlFor="ad-c-banner-file" className="field__label">
                Upload banner
              </label>
              <input
                ref={fileRef}
                id="ad-c-banner-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                onChange={(e) => handleBannerFile(e.target.files?.[0])}
                disabled={bannerBusy}
                className="ad-file"
              />
              <label htmlFor="ad-c-banner" className="field__label">
                Or enter a path / URL from /public
              </label>
              <input
                id="ad-c-banner"
                className="ad-input"
                value={form.banner.startsWith("data:") ? "" : form.banner}
                onChange={(e) => setField("banner", e.target.value)}
                placeholder="/product-images-v2/example.webp"
              />
              {form.banner.startsWith("data:") && (
                <p className="field__hint">
                  Uploaded image in use ({Math.round((form.banner.length * 3) / 4 / 1024)} KB).{" "}
                  <button
                    type="button"
                    className="ad-linkbtn ad-linkbtn--danger"
                    onClick={() => setField("banner", "")}
                  >
                    Remove
                  </button>
                </p>
              )}
              {bannerBusy && (
                <span className="ad-status" role="status" aria-live="polite">
                  Resizing image…
                </span>
              )}
            </div>
          </div>
        </section>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-c-products">
          <h2 id="ad-c-products" className="ad-panel__title">
            Product assignment
          </h2>
          <p className="ad-form__hint">
            Pick products for this {TYPE_LABELS[form.type].toLowerCase()}. Leave empty to keep the seed behaviour
            (category name match or legacy match list).
          </p>
          <div className="ad-field">
            <label htmlFor="ad-c-product-search" className="field__label">
              Search products
            </label>
            <input
              id="ad-c-product-search"
              type="search"
              className="ad-input"
              placeholder="Search by name, category or slug…"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
          </div>
          <p className="ad-form__hint" aria-live="polite">
            {form.productIds.length} product{form.productIds.length === 1 ? "" : "s"} assigned
          </p>
          <ul className="ad-picker">
            {productChoices.map((product) => {
              const checked = form.productIds.some((x) => String(x) === String(product.id));
              return (
                <li key={product.id}>
                  <label className={`ad-picker__item${checked ? " is-checked" : ""}`}>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProduct(product.id)}
                    />
                    <img src={product.images?.[0]?.url} alt="" width="40" height="40" />
                    <span className="ad-picker__text">
                      <span className="ad-picker__name">{product.name}</span>
                      <span className="ad-picker__meta">
                        {product.category} · {formatINR(product.price)}
                        {product.status === "draft" ? " · Draft" : ""}
                      </span>
                    </span>
                    {checked && <Tag tone="tan">Assigned</Tag>}
                  </label>
                </li>
              );
            })}
            {productChoices.length === 0 && <li className="ad-picker__none">No products match that search.</li>}
          </ul>
        </section>

        <div className="ad-formbar">
          <Button variant="outline" onClick={requestCancel} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" variant="primary" loading={submitting}>
            {isNew ? "Create collection" : "Save changes"}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={discardOpen}
        title="Discard unsaved changes?"
        message="Your edits to this collection will be lost."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onCancel={() => setDiscardOpen(false)}
        onConfirm={() => {
          setDiscardOpen(false);
          navigate(ROUTES.adminCollections);
        }}
      />
      <AdminToast toast={toast} onClose={clearToast} />
    </>
  );
}

export default function AdminCollections() {
  const { pathname } = useLocation();
  const collectionId = getCollectionIdFromPath(pathname);
  if (collectionId) return <AdminCollectionForm collectionId={collectionId} />;
  return <AdminCollectionList />;
}
