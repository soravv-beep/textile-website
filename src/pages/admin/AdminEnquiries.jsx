/**
 * Admin Enquiries — bulk enquiry list, detail and internal status/notes.
 * Reads the existing localStorage fallback (wovenhaat.bulkEnquiries) through
 * adminStore; submission and reference logic are untouched.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import PageMeta from "../../components/PageMeta.jsx";
import { Button, Modal, Tag } from "../../components/ui/index.js";
import { ROUTES } from "../../constants/routes.js";
import { refreshAdminData, updateEnquiry } from "../../services/adminStore.js";
import { useAdminData } from "../../hooks/useAdminData.js";
import { AdminEmpty, AdminPageHeader, AdminToast, StatusPill } from "./AdminShared.jsx";
import { useAdminToast } from "./useAdminToast.js";

const STATUS_OPTIONS = [
  { value: "new", label: "New" },
  { value: "quoted", label: "Quoted" },
  { value: "won", label: "Won" },
  { value: "lost", label: "Lost" }
];

const PAYLOAD_FIELDS = [
  ["company", "Company"],
  ["contactName", "Contact name"],
  ["email", "Email"],
  ["phone", "Phone"],
  ["country", "Country"],
  ["businessType", "Business type"],
  ["productType", "Product type"],
  ["quantity", "Quantity"],
  ["size", "Size"],
  ["material", "Material"],
  ["colour", "Colour"],
  ["city", "City"],
  ["deliveryCountry", "Delivery country"],
  ["deadline", "Deadline"],
  ["samples", "Samples"],
  ["notes", "Notes from buyer"],
  ["reference", "Reference"],
  ["source", "Source"]
];

function formatDateTime(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit"
  });
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

function displayValue(value) {
  if (value === null || value === undefined || value === "") return "—";
  if (Array.isArray(value)) return value.join(", ") || "—";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

function attachmentNames(payload) {
  const names = [];
  ["fileName", "filename", "fileNames", "files", "attachment", "attachments"].forEach((key) => {
    const value = payload?.[key];
    if (!value) return;
    if (typeof value === "string") names.push(value);
    else if (Array.isArray(value)) {
      value.forEach((v) => {
        if (typeof v === "string") names.push(v);
        else if (v && typeof v === "object" && v.name) names.push(v.name);
      });
    } else if (typeof value === "object" && value.name) names.push(value.name);
  });
  return Array.from(new Set(names));
}

export default function AdminEnquiries() {
  const rawEnquiries = useAdminData("enquiries");
  const enquiries = useMemo(
    () => (Array.isArray(rawEnquiries) ? rawEnquiries.filter(Boolean) : []),
    [rawEnquiries]
  );
  const { toast, showToast, clearToast } = useAdminToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [activeRef, setActiveRef] = useState(null);
  const [status, setStatus] = useState("new");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const headingRef = useRef(null);

  useEffect(() => {
    refreshAdminData();
  }, []);

  const active = activeRef ? enquiries.find((e) => e.reference === activeRef) || null : null;

  useEffect(() => {
    if (active) {
      setStatus(active.status || "new");
      setNotes(active.notes || "");
    }
  }, [active?.reference, active?.updatedAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const statusOptions = useMemo(() => {
    const set = new Set(STATUS_OPTIONS.map((s) => s.value));
    enquiries.forEach((e) => e.status && set.add(e.status));
    return Array.from(set);
  }, [enquiries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = enquiries.filter((enq) => {
      if (statusFilter !== "All" && (enq?.status || "new") !== statusFilter) return false;
      if (!q) return true;
      const p = enq?.payload || {};
      return `${enq?.reference || ""} ${p.company || ""} ${p.contactName || ""} ${p.productType || ""} ${p.email || ""}`
        .toLowerCase()
        .includes(q);
    });
    const sorted = [...list];
    sorted.sort((a, b) => {
      const at = new Date(a.savedAt || 0).getTime();
      const bt = new Date(b.savedAt || 0).getTime();
      return sortBy === "oldest" ? at - bt : bt - at;
    });
    return sorted;
  }, [enquiries, search, statusFilter, sortBy]);

  const openDetail = (enq) => {
    setActiveRef(enq.reference);
    setStatus(enq.status || "new");
    setNotes(enq.notes || "");
  };

  const closeDetail = () => {
    setActiveRef(null);
    window.requestAnimationFrame(() => {
      if (headingRef.current) headingRef.current.focus();
    });
  };

  const handleSave = async (event) => {
    event.preventDefault();
    if (!active) return;
    setSaving(true);
    try {
      await updateEnquiry(active.reference, { status, notes: notes.trim() });
      showToast(`Enquiry ${active.reference} saved.`);
    } catch (error) {
      showToast(error.message, "error");
    } finally {
      setSaving(false);
    }
  };

  const files = active ? attachmentNames(active.payload) : [];

  return (
    <>
      <PageMeta title="Bulk Enquiries — Admin | WovenHaat" description="Review bulk order enquiries." />
      <AdminPageHeader
        title="Bulk Enquiries"
        subtitle={`${enquiries.length} enquir${enquiries.length === 1 ? "y" : "ies"} from the bulk orders form (local fallback list).`}
      />
      <h2 ref={headingRef} id="ad-enq-heading" className="ad-sr-heading" tabIndex={-1}>
        Enquiry list
      </h2>

      <section className="ad-panel" aria-labelledby="ad-enq-list-heading">
        <h2 id="ad-enq-list-heading" className="visually-hidden">
          Enquiry list
        </h2>

        <div className="ad-toolbar" role="search">
          <div className="ad-field ad-field--grow">
            <label htmlFor="ad-enq-search" className="ad-sr-label">
              Search enquiries
            </label>
            <input
              id="ad-enq-search"
              type="search"
              className="ad-input"
              placeholder="Search reference, company, contact or product type…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ad-field">
            <label htmlFor="ad-enq-status" className="ad-sr-label">
              Filter by status
            </label>
            <select
              id="ad-enq-status"
              className="ad-input ad-input--select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All statuses</option>
              {statusOptions.map((value) => (
                <option key={value} value={value}>
                  {STATUS_OPTIONS.find((s) => s.value === value)?.label || value}
                </option>
              ))}
            </select>
          </div>
          <div className="ad-field">
            <label htmlFor="ad-enq-sort" className="ad-sr-label">
              Sort by date
            </label>
            <select
              id="ad-enq-sort"
              className="ad-input ad-input--select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <AdminEmpty
            title={enquiries.length === 0 ? "No enquiries yet" : "No enquiries match these filters"}
            text={
              enquiries.length === 0
                ? "Bulk order enquiries submitted on the storefront are saved here in demo mode."
                : "Try a different search, status or sort."
            }
            action={
              enquiries.length === 0 ? (
                <Button as={Link} to={ROUTES.bulkOrders} variant="primary" size="sm">
                  Open bulk orders form
                </Button>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearch("");
                    setStatusFilter("All");
                    setSortBy("newest");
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
                <caption className="visually-hidden">Bulk enquiries</caption>
                <thead>
                  <tr>
                    <th scope="col">Reference</th>
                    <th scope="col">Company</th>
                    <th scope="col">Product &amp; quantity</th>
                    <th scope="col">Deadline</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((enq) => {
                    const p = enq.payload || {};
                    return (
                      <tr key={enq.reference}>
                        <th scope="row" className="ad-ordercell">
                          <span className="ad-ordercell__id">{enq.reference}</span>
                          <span className="ad-ordercell__sub">{formatDate(enq.savedAt)}</span>
                        </th>
                        <td>
                          <span className="ad-ordercell__id">{p.company || "—"}</span>
                          <span className="ad-ordercell__sub">{p.contactName || p.email || "—"}</span>
                        </td>
                        <td>
                          <span className="ad-ordercell__id">{p.productType || "—"}</span>
                          <span className="ad-ordercell__sub">{p.quantity ? `${p.quantity}` : "Quantity —"}</span>
                        </td>
                        <td>{displayValue(p.deadline)}</td>
                        <td>
                          <StatusPill status={enq.status || "new"} />
                        </td>
                        <td>
                          <div className="ad-rowactions">
                            <button type="button" className="ad-linkbtn" onClick={() => openDetail(enq)}>
                              View details
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="ad-mlist ad-mlist--products-admin" aria-label="Bulk enquiries">
              {filtered.map((enq) => {
                const p = enq.payload || {};
                return (
                  <li key={enq.reference}>
                    <article className="ad-mcard ad-mcard--manage">
                      <div className="ad-mcard__grow">
                        <span className="ad-mcard__title">{enq.reference}</span>
                        <span className="ad-mcard__meta">
                          {p.company || "—"} · {p.productType || "—"}
                          {p.quantity ? ` · Qty ${p.quantity}` : ""}
                        </span>
                        <span className="ad-mcard__meta">
                          Deadline: {displayValue(p.deadline)} · {formatDate(enq.savedAt)}
                        </span>
                        <span className="ad-mcard__tags">
                          <StatusPill status={enq.status || "new"} />
                          {enq.notes && <Tag tone="tan">Has notes</Tag>}
                        </span>
                      </div>
                      <div className="ad-rowactions">
                        <button type="button" className="ad-linkbtn" onClick={() => openDetail(enq)}>
                          View details
                        </button>
                      </div>
                    </article>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </section>

      <Modal
        open={!!active}
        onClose={closeDetail}
        title={active ? `Enquiry ${active.reference}` : "Enquiry"}
      >
        {active && (
          <form className="ad-enqdetail" onSubmit={handleSave}>
            <div className="ad-orderdetail__top">
              <StatusPill status={status} />
              <span className="ad-orderdetail__date">Received {formatDateTime(active.savedAt)}</span>
            </div>

            <section aria-labelledby="ad-enq-fields-heading">
              <h3 id="ad-enq-fields-heading" className="ad-orderdetail__heading">
                Enquiry details
              </h3>
              <dl className="ad-deflist">
                {PAYLOAD_FIELDS.map(([key, label]) => (
                  <div key={key}>
                    <dt>{label}</dt>
                    <dd>{displayValue(active.payload?.[key])}</dd>
                  </div>
                ))}
              </dl>
            </section>

            <section aria-labelledby="ad-enq-files-heading">
              <h3 id="ad-enq-files-heading" className="ad-orderdetail__heading">
                Uploaded files
              </h3>
              {files.length > 0 ? (
                <ul className="ad-filelist">
                  {files.map((name) => (
                    <li key={name}>{name}</li>
                  ))}
                </ul>
              ) : (
                <p className="ad-form__hint">
                  No file names are available. The current bulk enquiry form sends the attachment to the endpoint but
                  does not store its name in the local fallback list.
                </p>
              )}
            </section>

            <section aria-labelledby="ad-enq-internal-heading" className="ad-enqdetail__internal">
              <h3 id="ad-enq-internal-heading" className="ad-orderdetail__heading">
                Internal follow-up
              </h3>
              <div className="ad-field">
                <label htmlFor="ad-enq-edit-status" className="field__label">
                  Internal status
                </label>
                <select
                  id="ad-enq-edit-status"
                  className="ad-input ad-input--select"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {STATUS_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="ad-field">
                <label htmlFor="ad-enq-edit-notes" className="field__label">
                  Internal notes
                </label>
                <textarea
                  id="ad-enq-edit-notes"
                  rows={4}
                  className="ad-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Quote sent, samples requested…"
                />
                <p className="field__hint">Only visible in admin. Stored under wovenhaat_admin_enquiries_v1.</p>
              </div>
              {active.updatedAt && (
                <p className="field__hint">Last updated {formatDateTime(active.updatedAt)}</p>
              )}
              <div className="ad-confirm__actions">
                <Button type="button" variant="outline" onClick={closeDetail} disabled={saving}>
                  Close
                </Button>
                <Button type="submit" variant="primary" loading={saving}>
                  Save enquiry
                </Button>
              </div>
            </section>
          </form>
        )}
      </Modal>

      <AdminToast toast={toast} onClose={clearToast} />
    </>
  );
}
