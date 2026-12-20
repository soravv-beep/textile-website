/**
 * Admin Journal — CRUD for stories with a section editor that produces the
 * same shape as src/data/journalContent.js.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import PageMeta from "../../components/PageMeta.jsx";
import { Button, Input, Select, Tag } from "../../components/ui/index.js";
import { ROUTES } from "../../constants/routes.js";
import { JOURNAL_CATEGORIES } from "../../data/journalContent.js";
import { formatINR } from "../../utils/format.js";
import { useAdminData } from "../../hooks/useAdminData.js";
import {
  createPost,
  duplicatePost,
  estimateReadMinutes,
  getPost,
  removePost,
  slugify,
  updatePost
} from "../../services/adminStore.js";
import { AdminEmpty, AdminPageHeader, AdminToast, ConfirmDialog, StatusPill } from "./AdminShared.jsx";
import { focusPageHeading, useAdminToast } from "./useAdminToast.js";
import { isAcceptedImage, resizeImageFile } from "../../utils/imageResize.js";

const CATEGORY_OPTIONS = JOURNAL_CATEGORIES.filter((c) => c !== "All Stories");

function dateToInput(value) {
  if (!value) return "";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return "";
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function inputToDisplay(value) {
  if (!value) return "";
  const [y, m, d] = value.split("-").map(Number);
  if (!y || !m || !d) return "";
  return new Date(y, m - 1, d).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric"
  });
}

const todayInput = () => dateToInput(new Date().toISOString());

const newSection = () => ({
  id: `sec-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
  heading: "",
  paragraphs: "",
  quote: "",
  quoteAuthor: "",
  image: "",
  imageCaption: ""
});

const emptyPost = () => ({
  id: null,
  title: "",
  slug: "",
  category: CATEGORY_OPTIONS[0] || "Colour Guides",
  cover: "",
  alt: "",
  excerpt: "",
  authorName: "",
  authorRole: "",
  date: todayInput(),
  readMinutes: "1",
  featured: false,
  status: "draft",
  sections: [newSection()],
  productIds: []
});

function recordToForm(record) {
  const sections = (record.sections || []).map((s) => ({
    id: s.id || slugify(s.heading) || `sec-${Math.random().toString(36).slice(2, 6)}`,
    heading: s.heading || "",
    paragraphs: (s.paragraphs || []).join("\n\n"),
    quote: s.quote || "",
    quoteAuthor: s.quoteAuthor || "",
    image: s.image || "",
    imageCaption: s.imageCaption || ""
  }));
  return {
    id: record.id,
    title: record.title || "",
    slug: record.slug || "",
    category: record.category || CATEGORY_OPTIONS[0] || "Colour Guides",
    cover: record.cover || "",
    alt: record.alt || "",
    excerpt: record.excerpt || "",
    authorName: record.authorName || "",
    authorRole: record.authorRole || "",
    date: dateToInput(record.date) || todayInput(),
    readMinutes: String(record.readMinutes || estimateReadMinutes(record.sections || [])),
    featured: !!record.featured,
    status: record.status === "published" ? "published" : "draft",
    sections: sections.length ? sections : [newSection()],
    productIds: Array.isArray(record.productIds) ? record.productIds : []
  };
}

function getPostIdFromPath(pathname) {
  const rest = pathname.replace(ROUTES.adminJournal, "").replace(/^\/+|\/+$/g, "");
  if (!rest || rest === "new") return rest || null;
  return rest.split("/")[0];
}

function splitParagraphs(text) {
  return String(text || "")
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

/* ------------------------------------------------------------------ */
/* List                                                                */
/* ------------------------------------------------------------------ */

function AdminJournalList() {
  const navigate = useNavigate();
  const location = useLocation();
  const rawPosts = useAdminData("journal");
  const posts = useMemo(
    () => (Array.isArray(rawPosts) ? rawPosts.filter(Boolean) : []),
    [rawPosts]
  );
  const { toast, showToast, clearToast } = useAdminToast();
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("All");
  const [statusFilter, setStatusFilter] = useState("All");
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

  const categories = useMemo(() => {
    const set = new Set(CATEGORY_OPTIONS);
    posts.forEach((p) => p.category && set.add(p.category));
    return ["All", ...Array.from(set)];
  }, [posts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((post) => {
      if (categoryFilter !== "All" && post?.category !== categoryFilter) return false;
      if (statusFilter !== "All" && (post?.status || "published") !== statusFilter) return false;
      if (q && !`${post?.title || ""} ${post?.slug || ""} ${post?.excerpt || ""}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [posts, search, categoryFilter, statusFilter]);

  const handleDelete = async () => {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      await removePost(confirmDelete.id);
      showToast(`"${confirmDelete.title}" was deleted.`);
      setConfirmDelete(null);
      focusPageHeading();
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setBusy(false);
    }
  };

  const handleDuplicate = async (post) => {
    try {
      const copy = await duplicatePost(post.id);
      showToast(`"${copy.title}" created as a draft.`);
    } catch (error) {
      showToast(error.message, "error");
    }
  };

  const rowActions = (post) => (
    <div className="ad-rowactions">
      <Link to={`${ROUTES.adminJournal}/${post.id}/edit`} className="ad-linkbtn">
        Edit
      </Link>
      <button type="button" className="ad-linkbtn" onClick={() => handleDuplicate(post)}>
        Duplicate
      </button>
      <button
        type="button"
        className="ad-linkbtn ad-linkbtn--danger"
        onClick={() => setConfirmDelete(post)}
      >
        Delete
      </button>
    </div>
  );

  return (
    <>
      <PageMeta title="Journal — Admin | WovenHaat" description="Manage journal stories." />
      <AdminPageHeader
        title="Journal"
        subtitle={`${posts.length} stor${posts.length === 1 ? "y" : "ies"} in the journal. Published posts show on /journal and Home.`}
        actions={
          <Button as={Link} to={`${ROUTES.adminJournal}/new`} variant="primary" size="sm">
            New post
          </Button>
        }
      />

      <section className="ad-panel" aria-labelledby="ad-j-list-heading">
        <h2 id="ad-j-list-heading" className="visually-hidden">
          Journal posts
        </h2>
        <div className="ad-toolbar" role="search">
          <div className="ad-field ad-field--grow">
            <label htmlFor="ad-j-search" className="ad-sr-label">
              Search posts
            </label>
            <input
              id="ad-j-search"
              type="search"
              className="ad-input"
              placeholder="Search title, slug or excerpt…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ad-field">
            <label htmlFor="ad-j-cat" className="ad-sr-label">
              Filter by category
            </label>
            <select
              id="ad-j-cat"
              className="ad-input ad-input--select"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="ad-field">
            <label htmlFor="ad-j-status" className="ad-sr-label">
              Filter by status
            </label>
            <select
              id="ad-j-status"
              className="ad-input ad-input--select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All statuses</option>
              <option value="published">Published</option>
              <option value="draft">Draft</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <AdminEmpty
            title={posts.length === 0 ? "No journal posts yet" : "No posts match these filters"}
            text={
              posts.length === 0
                ? "Write your first story for the journal."
                : "Try another search, category or status."
            }
            action={
              posts.length === 0 ? (
                <Button as={Link} to={`${ROUTES.adminJournal}/new`} variant="primary" size="sm">
                  New post
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setCategoryFilter("All");
                    setStatusFilter("All");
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
                <caption className="visually-hidden">Journal posts</caption>
                <thead>
                  <tr>
                    <th scope="col">Story</th>
                    <th scope="col">Category</th>
                    <th scope="col">Date</th>
                    <th scope="col" className="ad-num">
                      Read
                    </th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((post) => (
                    <tr key={post.id}>
                      <th scope="row" className="ad-ordercell">
                        <span className="ad-prodcell">
                          <img
                            src={post.cover}
                            alt=""
                            className="ad-prodcell__thumb"
                            width="40"
                            height="40"
                          />
                          <span>
                            <span className="ad-prodcell__name">{post.title}</span>
                            <span className="ad-prodcell__slug">{post.slug}</span>
                          </span>
                        </span>
                      </th>
                      <td>{post.category}</td>
                      <td>{post.date}</td>
                      <td className="ad-num">{post.readMinutes} min</td>
                      <td>
                        <StatusPill status={post.status || "published"} />
                      </td>
                      <td>{rowActions(post)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="ad-mlist ad-mlist--products-admin" aria-label="Journal posts">
              {filtered.map((post) => (
                <li key={post.id}>
                  <article className="ad-mcard ad-mcard--manage">
                    <div className="ad-mcard__row">
                      <img src={post.cover} alt="" className="ad-mcard__thumb" width="48" height="48" />
                      <div className="ad-mcard__grow">
                        <span className="ad-mcard__title">{post.title}</span>
                        <span className="ad-mcard__meta">
                          {post.category} · {post.date} · {post.readMinutes} min
                        </span>
                        <span className="ad-mcard__tags">
                          <StatusPill status={post.status || "published"} />
                          {post.featured && <Tag tone="tan">Featured</Tag>}
                        </span>
                      </div>
                    </div>
                    {rowActions(post)}
                  </article>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete journal post?"
        message={
          confirmDelete
            ? `Delete "${confirmDelete.title}"? It will disappear from /journal, story pages and Home.`
            : ""
        }
        confirmLabel="Delete post"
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

function AdminJournalForm({ postId }) {
  const isNew = postId === "new";
  const navigate = useNavigate();
  const posts = useAdminData("journal");
  const products = useAdminData("products");
  const { toast, showToast, clearToast } = useAdminToast();

  const [form, setForm] = useState(emptyPost);
  const [initial, setInitial] = useState(null);
  const [loading, setLoading] = useState(!isNew);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [readTouched, setReadTouched] = useState(!isNew);
  const [productSearch, setProductSearch] = useState("");
  const [coverBusy, setCoverBusy] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const coverRef = useRef(null);

  useEffect(() => {
    let active = true;
    if (isNew) {
      const base = emptyPost();
      setForm(base);
      setInitial(JSON.stringify(base));
      setLoading(false);
      return undefined;
    }
    (async () => {
      try {
        const record = await getPost(postId);
        if (!active) return;
        if (!record) {
          showToast("That post no longer exists.", "error");
          navigate(ROUTES.adminJournal, { replace: true });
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
  }, [postId, isNew, navigate, showToast]);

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

  const estimated = useMemo(
    () =>
      estimateReadMinutes(
        form.sections.map((s) => ({
          heading: s.heading,
          paragraphs: splitParagraphs(s.paragraphs),
          quote: s.quote
        }))
      ),
    [form.sections]
  );

  const setField = (key, value) => {
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      if (key === "title" && !slugTouched) next.slug = slugify(value);
      if (key === "sections" && !readTouched) next.readMinutes = String(estimated);
      return next;
    });
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const setSectionField = (index, key, value) => {
    setForm((prev) => {
      const sections = prev.sections.map((s, i) => (i === index ? { ...s, [key]: value } : s));
      const nextEstimate = estimateReadMinutes(
        sections.map((s) => ({
          heading: s.heading,
          paragraphs: splitParagraphs(s.paragraphs),
          quote: s.quote
        }))
      );
      return { ...prev, sections, ...(readTouched ? {} : { readMinutes: String(nextEstimate) }) };
    });
    setErrors((prev) => ({ ...prev, sections: undefined, [`sec-${index}-heading`]: undefined, [`sec-${index}-paragraphs`]: undefined }));
  };

  const moveSection = (index, direction) => {
    setForm((prev) => {
      const target = index + direction;
      if (target < 0 || target >= prev.sections.length) return prev;
      const sections = [...prev.sections];
      [sections[index], sections[target]] = [sections[target], sections[index]];
      return { ...prev, sections };
    });
  };

  const removeSection = (index) => {
    setForm((prev) => ({
      ...prev,
      sections: prev.sections.length > 1 ? prev.sections.filter((_, i) => i !== index) : prev.sections
    }));
  };

  const addSection = () => {
    setForm((prev) => ({ ...prev, sections: [...prev.sections, newSection()] }));
  };

  const handleCoverFile = async (file) => {
    if (!file) return;
    if (!isAcceptedImage(file)) {
      showToast("Choose a JPG, PNG, WebP, GIF or AVIF image.", "error");
      return;
    }
    setCoverBusy(true);
    try {
      const resized = await resizeImageFile(file, 1400);
      setField("cover", resized.url);
      showToast("Cover image resized and added.");
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setCoverBusy(false);
      if (coverRef.current) coverRef.current.value = "";
    }
  };

  const toggleProduct = (id) => {
    setForm((prev) => {
      const key = String(id);
      const has = prev.productIds.some((x) => String(x) === key);
      return {
        ...prev,
        productIds: has ? prev.productIds.filter((x) => String(x) !== key) : [...prev.productIds, id]
      };
    });
  };

  const productChoices = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    return products
      .filter((p) => !q || `${p.name} ${p.category} ${p.slug}`.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [products, productSearch]);

  const categoryOptions = useMemo(() => {
    const set = new Set(CATEGORY_OPTIONS);
    posts.forEach((p) => p.category && set.add(p.category));
    return Array.from(set);
  }, [posts]);

  const validate = () => {
    const next = {};
    if (!form.title.trim()) next["ad-j-title"] = "Title is required.";
    const slug = slugify(form.slug || form.title);
    if (!slug) next["ad-j-slug"] = "Slug is required.";
    else if (posts.some((p) => p.slug === slug && String(p.id) !== String(form.id))) {
      next["ad-j-slug"] = "This slug is already in use. Choose another one.";
    }
    if (!form.category.trim()) next["ad-j-category"] = "Category is required.";
    if (!form.date) next["ad-j-date"] = "Choose a publish date.";
    if (form.excerpt.trim().length < 10) next["ad-j-excerpt"] = "Write a short excerpt (at least 10 characters).";
    if (form.authorName.trim().length < 2) next["ad-j-author"] = "Author name is required.";
    const minutes = Number(form.readMinutes);
    if (form.readMinutes === "" || !Number.isFinite(minutes) || minutes < 1 || !Number.isInteger(minutes)) {
      next["ad-j-read"] = "Read time must be a whole number of minutes (1 or more).";
    }
    form.sections.forEach((section, index) => {
      if (!section.heading.trim()) {
        next[`sec-${index}-heading`] = "Section heading is required.";
      }
      if (splitParagraphs(section.paragraphs).length === 0) {
        next[`sec-${index}-paragraphs`] = "Add at least one paragraph.";
      }
    });
    return next;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = validate();
    setErrors(nextErrors);
    const keys = Object.keys(nextErrors);
    if (keys.length) {
      const el = document.getElementById(keys[0]);
      if (el) {
        el.focus();
        el.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      showToast(`${keys.length} field${keys.length === 1 ? "" : "s"} need attention.`, "error");
      return;
    }
    const sections = form.sections.map((s, index) => ({
      id: s.id || slugify(s.heading) || `section-${index + 1}`,
      heading: s.heading.trim(),
      paragraphs: splitParagraphs(s.paragraphs),
      quote: s.quote.trim(),
      quoteAuthor: s.quoteAuthor.trim(),
      image: s.image.trim(),
      imageCaption: s.imageCaption.trim()
    }));
    const payload = {
      title: form.title.trim(),
      slug: slugify(form.slug || form.title),
      category: form.category.trim(),
      label: form.category.trim(),
      cover: form.cover.trim(),
      alt: form.alt.trim() || form.title.trim(),
      excerpt: form.excerpt.trim(),
      authorName: form.authorName.trim(),
      authorRole: form.authorRole.trim(),
      date: inputToDisplay(form.date) || form.date,
      readMinutes: Number(form.readMinutes),
      featured: form.featured,
      status: form.status,
      sections,
      productIds: form.productIds
    };
    setSubmitting(true);
    try {
      if (isNew) await createPost(payload);
      else await updatePost(form.id, payload);
      navigate(ROUTES.adminJournal, {
        state: { flash: isNew ? "Journal post created." : "Journal post saved." }
      });
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setSubmitting(false);
    }
  };

  const requestCancel = () => {
    if (dirty) setDiscardOpen(true);
    else navigate(ROUTES.adminJournal);
  };

  if (loading) {
    return (
      <>
        <AdminPageHeader title="Edit post" subtitle="Loading post…" />
        <div className="ad-panel" role="status" aria-live="polite">
          <span className="visually-hidden">Loading post…</span>
          <span className="ad-skel__line ad-skel__line--lg" />
        </div>
      </>
    );
  }

  return (
    <>
      <PageMeta
        title={`${isNew ? "New post" : "Edit post"} — Admin | WovenHaat`}
        description="Write or edit a journal story."
      />
      <AdminPageHeader
        title={isNew ? "New journal post" : "Edit journal post"}
        subtitle={isNew ? "Write a story for /journal and the Home teaser." : `Editing "${form.title}".`}
        actions={
          <Button variant="outline" size="sm" onClick={requestCancel}>
            Back to journal
          </Button>
        }
      />

      <form className="ad-form" onSubmit={handleSubmit} noValidate>
        <datalist id="ad-j-cat-list">
          {categoryOptions.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-j-basics">
          <h2 id="ad-j-basics" className="ad-panel__title">
            Story details
          </h2>
          <div className="ad-form__grid">
            <Input
              id="ad-j-title"
              label="Title"
              value={form.title}
              onChange={(e) => setField("title", e.target.value)}
              error={errors["ad-j-title"]}
              required
            />
            <Input
              id="ad-j-slug"
              label="Slug"
              value={form.slug}
              onChange={(e) => {
                setSlugTouched(true);
                setField("slug", e.target.value);
              }}
              error={errors["ad-j-slug"]}
              hint="Used in the /journal/:slug URL. Must be unique."
              required
            />
            <div className="ad-field">
              <label htmlFor="ad-j-category" className="field__label">
                Category
              </label>
              <input
                id="ad-j-category"
                list="ad-j-cat-list"
                className={`field__control${errors["ad-j-category"] ? " is-invalid" : ""}`}
                value={form.category}
                onChange={(e) => setField("category", e.target.value)}
                aria-invalid={errors["ad-j-category"] ? "true" : undefined}
                aria-describedby={errors["ad-j-category"] ? "ad-j-category-error" : undefined}
                required
              />
              {errors["ad-j-category"] && (
                <p id="ad-j-category-error" className="field__error" role="alert">
                  {errors["ad-j-category"]}
                </p>
              )}
            </div>
            <Input
              id="ad-j-date"
              label="Publish date"
              type="date"
              value={form.date}
              onChange={(e) => setField("date", e.target.value)}
              error={errors["ad-j-date"]}
              required
            />
            <Input
              id="ad-j-author"
              label="Author name"
              value={form.authorName}
              onChange={(e) => setField("authorName", e.target.value)}
              error={errors["ad-j-author"]}
              required
            />
            <Input
              id="ad-j-role"
              label="Author role"
              value={form.authorRole}
              onChange={(e) => setField("authorRole", e.target.value)}
              optional
            />
            <div className="ad-field">
              <label htmlFor="ad-j-read" className="field__label">
                Read time (minutes)
              </label>
              <div className="ad-inline">
                <input
                  id="ad-j-read"
                  type="number"
                  min="1"
                  step="1"
                  className={`field__control${errors["ad-j-read"] ? " is-invalid" : ""}`}
                  value={form.readMinutes}
                  onChange={(e) => {
                    setReadTouched(true);
                    setField("readMinutes", e.target.value);
                  }}
                  aria-invalid={errors["ad-j-read"] ? "true" : undefined}
                  aria-describedby={errors["ad-j-read"] ? "ad-j-read-error" : "ad-j-read-hint"}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setReadTouched(false);
                    setForm((prev) => ({ ...prev, readMinutes: String(estimated) }));
                    setErrors((prev) => ({ ...prev, "ad-j-read": undefined }));
                  }}
                >
                  Auto-estimate
                </Button>
              </div>
              {errors["ad-j-read"] ? (
                <p id="ad-j-read-error" className="field__error" role="alert">
                  {errors["ad-j-read"]}
                </p>
              ) : (
                <p id="ad-j-read-hint" className="field__hint">
                  Estimated from the sections: about {estimated} min.
                </p>
              )}
            </div>
            <Select
              id="ad-j-status"
              label="Publish state"
              value={form.status}
              onChange={(e) => setField("status", e.target.value)}
              options={[
                { value: "published", label: "Published" },
                { value: "draft", label: "Draft — hidden from storefront" }
              ]}
            />
            <div className="ad-fieldset">
              <span className="field__label">Flags</span>
              <div className="ad-checkrow">
                <label className="ad-check">
                  <input
                    type="checkbox"
                    checked={form.featured}
                    onChange={(e) => setField("featured", e.target.checked)}
                  />
                  <span>Featured story</span>
                </label>
              </div>
            </div>
          </div>
          <div className="ad-field">
            <label htmlFor="ad-j-excerpt" className="field__label">
              Excerpt
            </label>
            <textarea
              id="ad-j-excerpt"
              rows={3}
              className={`field__control${errors["ad-j-excerpt"] ? " is-invalid" : ""}`}
              value={form.excerpt}
              onChange={(e) => setField("excerpt", e.target.value)}
              aria-invalid={errors["ad-j-excerpt"] ? "true" : undefined}
              aria-describedby={errors["ad-j-excerpt"] ? "ad-j-excerpt-error" : undefined}
            />
            {errors["ad-j-excerpt"] && (
              <p id="ad-j-excerpt-error" className="field__error" role="alert">
                {errors["ad-j-excerpt"]}
              </p>
            )}
          </div>
        </section>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-j-cover-heading">
          <h2 id="ad-j-cover-heading" className="ad-panel__title">
            Cover image
          </h2>
          <div className="ad-banner">
            {form.cover ? (
              <img src={form.cover} alt="" className="ad-banner__preview" />
            ) : (
              <div className="ad-banner__empty">No cover selected</div>
            )}
            <div className="ad-banner__controls">
              <label htmlFor="ad-j-cover-file" className="field__label">
                Upload cover
              </label>
              <input
                ref={coverRef}
                id="ad-j-cover-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
                onChange={(e) => handleCoverFile(e.target.files?.[0])}
                disabled={coverBusy}
                className="ad-file"
              />
              <label htmlFor="ad-j-cover" className="field__label">
                Or enter a path / URL from /public
              </label>
              <input
                id="ad-j-cover"
                className="field__control"
                value={form.cover.startsWith("data:") ? "" : form.cover}
                onChange={(e) => setField("cover", e.target.value)}
                placeholder="/product-images-v2/example.webp"
              />
              <Input
                id="ad-j-alt"
                label="Cover alt text"
                value={form.alt}
                onChange={(e) => setField("alt", e.target.value)}
                hint="Falls back to the title when empty."
                optional
              />
              {coverBusy && (
                <span className="ad-status" role="status" aria-live="polite">
                  Resizing image…
                </span>
              )}
            </div>
          </div>
        </section>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-j-sections-heading">
          <div className="ad-panel__head">
            <h2 id="ad-j-sections-heading" className="ad-panel__title">
              Sections
            </h2>
            <Button type="button" variant="outline" size="sm" onClick={addSection}>
              Add section
            </Button>
          </div>
          <p className="ad-form__hint">
            Separate paragraphs with a blank line. Sections become the story body, table of contents and anchors.
          </p>
          {errors.sections && (
            <p className="field__error" role="alert">
              {errors.sections}
            </p>
          )}
          <ol className="ad-sections">
            {form.sections.map((section, index) => {
              const headingErr = errors[`sec-${index}-heading`];
              const paraErr = errors[`sec-${index}-paragraphs`];
              return (
                <li key={section.id} className="ad-sectioncard">
                  <div className="ad-sectioncard__head">
                    <h3 className="ad-sectioncard__title">Section {index + 1}</h3>
                    <div className="ad-sectioncard__tools">
                      <button
                        type="button"
                        className="ad-iconbtn"
                        onClick={() => moveSection(index, -1)}
                        disabled={index === 0}
                        aria-label={`Move section ${index + 1} up`}
                      >
                        ↑ Up
                      </button>
                      <button
                        type="button"
                        className="ad-iconbtn"
                        onClick={() => moveSection(index, 1)}
                        disabled={index === form.sections.length - 1}
                        aria-label={`Move section ${index + 1} down`}
                      >
                        ↓ Down
                      </button>
                      <button
                        type="button"
                        className="ad-iconbtn ad-iconbtn--danger"
                        onClick={() => removeSection(index)}
                        disabled={form.sections.length <= 1}
                        aria-label={`Remove section ${index + 1}`}
                      >
                        Remove
                      </button>
                    </div>
                  </div>
                  <div className="ad-field">
                    <label htmlFor={`sec-${index}-heading`} className="field__label">
                      Heading
                    </label>
                    <input
                      id={`sec-${index}-heading`}
                      className={`field__control${headingErr ? " is-invalid" : ""}`}
                      value={section.heading}
                      onChange={(e) => setSectionField(index, "heading", e.target.value)}
                      aria-invalid={headingErr ? "true" : undefined}
                      aria-describedby={headingErr ? `sec-${index}-heading-error` : undefined}
                    />
                    {headingErr && (
                      <p id={`sec-${index}-heading-error`} className="field__error" role="alert">
                        {headingErr}
                      </p>
                    )}
                  </div>
                  <div className="ad-field">
                    <label htmlFor={`sec-${index}-paragraphs`} className="field__label">
                      Paragraphs
                    </label>
                    <textarea
                      id={`sec-${index}-paragraphs`}
                      rows={5}
                      className={`field__control${paraErr ? " is-invalid" : ""}`}
                      value={section.paragraphs}
                      onChange={(e) => setSectionField(index, "paragraphs", e.target.value)}
                      aria-invalid={paraErr ? "true" : undefined}
                      aria-describedby={paraErr ? `sec-${index}-paragraphs-error` : undefined}
                      placeholder="First paragraph…&#10;&#10;Second paragraph…"
                    />
                    {paraErr && (
                      <p id={`sec-${index}-paragraphs-error`} className="field__error" role="alert">
                        {paraErr}
                      </p>
                    )}
                  </div>
                  <div className="ad-form__grid">
                    <Input
                      id={`sec-${index}-image`}
                      label="Optional image path / URL"
                      value={section.image}
                      onChange={(e) => setSectionField(index, "image", e.target.value)}
                      placeholder="/product-images-v2/example.webp"
                      optional
                    />
                    <Input
                      id={`sec-${index}-caption`}
                      label="Image caption"
                      value={section.imageCaption}
                      onChange={(e) => setSectionField(index, "imageCaption", e.target.value)}
                      optional
                    />
                    <Input
                      id={`sec-${index}-quote`}
                      label="Pull quote"
                      value={section.quote}
                      onChange={(e) => setSectionField(index, "quote", e.target.value)}
                      optional
                    />
                    <Input
                      id={`sec-${index}-quoteauthor`}
                      label="Quote author"
                      value={section.quoteAuthor}
                      onChange={(e) => setSectionField(index, "quoteAuthor", e.target.value)}
                      optional
                    />
                  </div>
                </li>
              );
            })}
          </ol>
        </section>

        <section className="ad-panel ad-form__section" aria-labelledby="ad-j-shop-heading">
          <h2 id="ad-j-shop-heading" className="ad-panel__title">
            Shop the Story
          </h2>
          <p className="ad-form__hint">
            Pick products to show under the story. Leave empty to fall back to the first three catalogue products.
          </p>
          <div className="ad-field">
            <label htmlFor="ad-j-product-search" className="field__label">
              Search products
            </label>
            <input
              id="ad-j-product-search"
              type="search"
              className="field__control"
              placeholder="Search by name, category or slug…"
              value={productSearch}
              onChange={(e) => setProductSearch(e.target.value)}
            />
          </div>
          <p className="ad-form__hint" aria-live="polite">
            {form.productIds.length} product{form.productIds.length === 1 ? "" : "s"} linked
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
                      </span>
                    </span>
                    {checked && <Tag tone="tan">Linked</Tag>}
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
            {isNew ? "Create post" : "Save changes"}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={discardOpen}
        title="Discard unsaved changes?"
        message="Your edits to this post will be lost."
        confirmLabel="Discard changes"
        cancelLabel="Keep editing"
        onCancel={() => setDiscardOpen(false)}
        onConfirm={() => {
          setDiscardOpen(false);
          navigate(ROUTES.adminJournal);
        }}
      />
      <AdminToast toast={toast} onClose={clearToast} />
    </>
  );
}

export default function AdminJournal() {
  const { pathname } = useLocation();
  const postId = getPostIdFromPath(pathname);
  if (postId) return <AdminJournalForm postId={postId} />;
  return <AdminJournalList />;
}
