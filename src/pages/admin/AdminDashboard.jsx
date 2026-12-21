/**
 * AdminDashboard — live overview computed from the merged admin data layer
 * (products, collections, journal, enquiries) and OrdersContext.
 * Every number is derived from real stored or seed data; nothing is invented.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import PageMeta from "../../components/PageMeta.jsx";
import Button from "../../components/ui/Button.jsx";
import Tag from "../../components/ui/Tag.jsx";
import { ROUTES } from "../../constants/routes.js";
import { STATUS_LABELS, useOrders } from "../../context/OrdersContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { formatINR } from "../../utils/format.js";
import { useAdminData } from "../../hooks/useAdminData.js";
import apiClient from "../../services/apiClient.js";
import { exportBackup, importBackup, resetToDemo } from "../../services/adminStore.js";
import { AdminEmpty, AdminToast, ConfirmDialog } from "./AdminShared.jsx";
import { focusPageHeading, useAdminToast } from "./useAdminToast.js";

const LOW_STOCK_THRESHOLD = 3;

const STATUS_ORDER = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "out_for_delivery",
  "delivered",
  "cancelled",
  "returned"
];

const STATUS_TONE = {
  pending: "tan",
  confirmed: "coral",
  processing: "tan",
  shipped: "outline",
  out_for_delivery: "tan",
  delivered: "eco",
  cancelled: "orange",
  returned: "outline"
};

const statusLabel = (status) => STATUS_LABELS[status] || status || "—";
const statusTone = (status) => STATUS_TONE[status] || "outline";

const formatDay = (value) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
};

const isoDay = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

function greetingFor(hour) {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

const getProductThumb = (product) => {
  if (!product || typeof product !== "object") return "";
  const first = Array.isArray(product.images) ? product.images[0] : null;
  if (typeof first === "string") return first;
  return first?.url || product.image || "";
};

export default function AdminDashboard() {
  const rawProducts = useAdminData("products");
  const rawCollections = useAdminData("collections");
  const rawJournal = useAdminData("journal");
  const rawEnquiries = useAdminData("enquiries");
  const { orders: customerOrders, adminOrders, fetchAdminOrders } = useOrders();
  const { user } = useAuth();
  const [dashboardApi, setDashboardApi] = useState(null);

  const products = useMemo(
    () => (Array.isArray(rawProducts) ? rawProducts.filter(Boolean) : []),
    [rawProducts]
  );
  const collections = useMemo(
    () => (Array.isArray(rawCollections) ? rawCollections.filter(Boolean) : []),
    [rawCollections]
  );
  const journal = useMemo(
    () => (Array.isArray(rawJournal) ? rawJournal.filter(Boolean) : []),
    [rawJournal]
  );
  const enquiries = useMemo(
    () => (Array.isArray(rawEnquiries) ? rawEnquiries.filter(Boolean) : []),
    [rawEnquiries]
  );
  const orders = useMemo(() => {
    const src = user?.role === "admin" && Array.isArray(adminOrders) ? adminOrders : customerOrders;
    return Array.isArray(src) ? src.filter(Boolean) : [];
  }, [user?.role, adminOrders, customerOrders]);

  useEffect(() => {
    if (user?.role !== "admin") return undefined;
    let cancelled = false;
    fetchAdminOrders();
    apiClient
      .get("/admin/dashboard")
      .then((data) => {
        if (!cancelled && data && typeof data === "object") {
          setDashboardApi(data);
        }
      })
      .catch(() => {
        /* keep local/store metrics on transient failure */
      });
    return () => {
      cancelled = true;
    };
  }, [user?.role, fetchAdminOrders]);
  const { toast, showToast, clearToast } = useAdminToast();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);

  const today = useMemo(() => new Date(), []);
  const firstName =
    user?.firstName || (user?.name ? String(user.name).trim().split(/\s+/)[0] : "") || "there";
  const greeting = `${greetingFor(today.getHours())}, ${firstName}`;
  const todayLong = today.toLocaleDateString("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric"
  });

  const metrics = useMemo(() => {
    const apiStats = dashboardApi?.stats || null;
    const orderList = orders;
    const activeOrders = orderList.filter((order) => order?.status !== "cancelled");
    const totalValue = activeOrders.reduce((sum, order) => sum + (Number(order?.total) || 0), 0);

    const statusCountsMap = apiStats?.ordersByStatus && orderList.length === 0
      ? apiStats.ordersByStatus
      : null;

    const byStatus = STATUS_ORDER.map((status) => ({
      status,
      count: statusCountsMap
        ? Number(statusCountsMap[status]) || 0
        : orderList.filter((order) => order?.status === status).length
    }))
      .filter((row) => row.count > 0)
      .map((row) => ({ ...row, label: statusLabel(row.status) }));

    const lowStock = products.length > 0
      ? products
          .filter((product) => (Number(product?.stock) || 0) <= LOW_STOCK_THRESHOLD)
          .sort((a, b) => (Number(a?.stock) || 0) - (Number(b?.stock) || 0))
      : Array.isArray(dashboardApi?.lowStockProducts)
        ? dashboardApi.lowStockProducts.filter(Boolean)
        : [];

    const recentOrders = orderList.length > 0
      ? [...orderList]
          .sort(
            (a, b) =>
              new Date(b?.placedAt || b?.createdAt || 0).getTime() -
              new Date(a?.placedAt || a?.createdAt || 0).getTime()
          )
          .slice(0, 5)
      : Array.isArray(dashboardApi?.recentOrders)
        ? dashboardApi.recentOrders.filter(Boolean).slice(0, 5)
        : [];

    const recentProducts = products.length > 0
      ? [...products]
          .sort((a, b) => {
            const at = String(a?.updatedAt || a?.createdAt || "");
            const bt = String(b?.updatedAt || b?.createdAt || "");
            if (at !== bt) return bt.localeCompare(at);
            const aId = Number(a?.id);
            const bId = Number(b?.id);
            if (Number.isFinite(aId) && Number.isFinite(bId) && aId !== bId) {
              return bId - aId;
            }
            return String(b?.id ?? "").localeCompare(String(a?.id ?? ""));
          })
          .slice(0, 5)
      : Array.isArray(dashboardApi?.recentProducts)
        ? dashboardApi.recentProducts.filter(Boolean).slice(0, 5)
        : [];

    const newEnquiries = enquiries.length > 0
      ? enquiries.filter((enquiry) => (enquiry?.status || "new") === "new")
      : Array.isArray(dashboardApi?.recentEnquiries)
        ? dashboardApi.recentEnquiries.filter((enquiry) => (enquiry?.status || "new") === "new")
        : [];

    return {
      apiStats,
      orderList,
      activeOrders,
      totalValue: orderList.length > 0 ? totalValue : Number(apiStats?.totalRevenue) || 0,
      byStatus,
      lowStock,
      recentOrders,
      recentProducts,
      newEnquiries
    };
  }, [orders, products, enquiries, dashboardApi]);

  const {
    apiStats,
    orderList,
    activeOrders,
    totalValue,
    byStatus,
    lowStock,
    recentOrders,
    recentProducts,
    newEnquiries
  } = metrics;

  const totalProductsCount = products.length || Number(apiStats?.totalProducts) || 0;
  const publishedProducts = products.length > 0
    ? products.filter((p) => (p?.status || "published") === "published").length
    : Number(apiStats?.activeProducts) || 0;
  const draftProducts = Math.max(0, totalProductsCount - publishedProducts);
  const categoryCount = collections.filter((c) => c?.type === "category").length;
  const totalCollectionsCount = collections.length || Number(apiStats?.totalCollections) || 0;
  const totalJournalCount = journal.length || Number(apiStats?.totalJournalPosts) || 0;
  const publishedPosts = journal.length > 0
    ? journal.filter((p) => (p?.status || "published") === "published").length
    : Number(apiStats?.publishedPosts) || 0;
  const totalOrdersCount = orderList.length || Number(apiStats?.totalOrders) || 0;
  const activeOrdersCount = orderList.length > 0
    ? activeOrders.length
    : Number(apiStats?.activeOrders) || 0;
  const totalEnquiriesCount = enquiries.length || Number(apiStats?.totalEnquiries) || 0;
  const newEnquiriesCount = enquiries.length > 0
    ? newEnquiries.length
    : Number(apiStats?.newEnquiries) || 0;

  const kpis = [
    {
      label: "Products",
      value: String(totalProductsCount),
      helper:
        totalProductsCount > 0
          ? `${publishedProducts} published · ${draftProducts} draft`
          : "No products yet",
      to: ROUTES.adminProducts
    },
    {
      label: "Collections",
      value: String(totalCollectionsCount),
      helper:
        totalCollectionsCount > 0
          ? `${categoryCount} ${categoryCount === 1 ? "category" : "categories"} · ${Math.max(0, totalCollectionsCount - categoryCount)} edits`
          : "No collections yet",
      to: ROUTES.adminCollections
    },
    {
      label: "Journal posts",
      value: String(totalJournalCount),
      helper:
        totalJournalCount > 0
          ? `${publishedPosts} published · ${Math.max(0, totalJournalCount - publishedPosts)} draft`
          : "No posts yet",
      to: ROUTES.adminJournal
    },
    {
      label: "Orders",
      value: String(totalOrdersCount),
      helper: totalOrdersCount
        ? `${activeOrdersCount} active · ${Math.max(0, totalOrdersCount - activeOrdersCount)} cancelled`
        : "No orders yet",
      to: ROUTES.adminOrders
    },
    {
      label: "Order value",
      value: formatINR(totalValue),
      helper: activeOrdersCount
        ? `Average ${formatINR(Math.round(totalValue / activeOrdersCount))} per active order`
        : "No orders yet",
      to: ROUTES.adminOrders
    },
    {
      label: "New enquiries",
      value: String(newEnquiriesCount),
      helper: totalEnquiriesCount
        ? `${totalEnquiriesCount} total ${totalEnquiriesCount === 1 ? "enquiry" : "enquiries"}`
        : "No enquiries yet",
      to: ROUTES.adminEnquiries
    }
  ];

  const handleExport = async () => {
    setBusy(true);
    try {
      const data = await exportBackup();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `wovenhaat-admin-backup-${isoDay(today)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      showToast("Backup exported as JSON.");
    } catch (error) {
      showToast(error.message || "Could not export the backup.", "error");
    } finally {
      setBusy(false);
    }
  };

  const handleImportFile = async (file) => {
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const counts = await importBackup(text);
      showToast(
        `Backup imported: ${counts.products} products, ${counts.collections} collections, ${counts.posts} posts.`
      );
    } catch (error) {
      showToast(error.message || "Could not import that backup.", "error");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const handleReset = async () => {
    setBusy(true);
    try {
      const counts = await resetToDemo();
      setResetOpen(false);
      showToast(
        `Demo data restored: ${counts.products} products, ${counts.collections} collections, ${counts.posts} posts.`
      );
      focusPageHeading();
    } catch (error) {
      showToast(error.message || "Could not reset the data.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageMeta title="Admin — WovenHaat" description="WovenHaat admin dashboard." />
      <div className="ad-dash">
        <header className="ad-dash__head">
          <div>
            <h1 id="ad-page-title" className="ad-greeting" tabIndex={-1}>
              {greeting}
            </h1>
            <p className="ad-date">
              <time dateTime={isoDay(today)}>{todayLong}</time>
            </p>
          </div>
          <nav className="ad-quick" aria-label="Quick actions">
            <Button as={Link} to={`${ROUTES.adminProducts}/new`} variant="primary" size="sm">
              New product
            </Button>
            <Button as={Link} to={`${ROUTES.adminCollections}/new`} variant="outline" size="sm">
              New collection
            </Button>
            <Button as={Link} to={`${ROUTES.adminJournal}/new`} variant="outline" size="sm">
              New post
            </Button>
          </nav>
        </header>

        <section className="ad-kpis ad-kpis--6" aria-labelledby="ad-kpi-heading">
          <h2 id="ad-kpi-heading" className="visually-hidden">
            Overview
          </h2>
          {kpis.map((kpi) => (
            <Link key={kpi.label} to={kpi.to} className="ad-kpi">
              <span className="ad-kpi__label">{kpi.label}</span>
              <span className="ad-kpi__value">{kpi.value}</span>
              <span className="ad-kpi__helper">{kpi.helper}</span>
            </Link>
          ))}
        </section>

        {/* Orders by status */}
        <section className="ad-panel ad-status" aria-labelledby="ad-status-heading">
          <div className="ad-panel__head">
            <h2 id="ad-status-heading" className="ad-panel__title">
              Orders by status
            </h2>
            <Link to={ROUTES.adminOrders} className="ad-panel__link">
              Manage orders
            </Link>
          </div>
          {byStatus.length === 0 ? (
            <AdminEmpty
              title="No orders yet"
              text="Orders placed on the storefront will show here by status."
              action={
                <Button as={Link} to={ROUTES.adminOrders} variant="outline" size="sm">
                  Open orders
                </Button>
              }
            />
          ) : (
            <>
              <div
                className="ad-statusbar"
                role="img"
                aria-label={byStatus.map((r) => `${r.label}: ${r.count}`).join(", ")}
              >
                {byStatus.map((row) => (
                  <span
                    key={row.status}
                    className={`ad-seg ad-seg--${row.status}`}
                    style={{ flexGrow: row.count }}
                  />
                ))}
              </div>
              <ul className="ad-legend">
                {byStatus.map((row) => (
                  <li key={row.status} className="ad-legend__item">
                    <span
                      className={`ad-legend__swatch ad-seg--${row.status}`}
                      aria-hidden="true"
                    />
                    <span>{row.label}</span>
                    <span className="ad-legend__count">{row.count}</span>
                  </li>
                ))}
              </ul>
              <ul className="ad-chips" aria-label="Orders by status">
                {byStatus.map((row) => (
                  <li key={row.status}>
                    <span className="ad-chip">
                      <span
                        className={`ad-chip__dot ad-seg--${row.status}`}
                        aria-hidden="true"
                      />
                      <span className="ad-chip__label">{row.label}</span>
                      <span className="ad-chip__count">{row.count}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <div className="ad-grid2">
          {/* Recent orders */}
          <section className="ad-panel" aria-labelledby="ad-orders-heading">
            <div className="ad-panel__head">
              <h2 id="ad-orders-heading" className="ad-panel__title">
                Recent orders
              </h2>
              <Link to={ROUTES.adminOrders} className="ad-panel__link">
                View all
              </Link>
            </div>
            {recentOrders.length === 0 ? (
              <AdminEmpty
                title="No orders yet"
                text="New orders will appear here as they come in."
                action={
                  <Button as={Link} to={ROUTES.adminOrders} variant="outline" size="sm">
                    Open orders
                  </Button>
                }
              />
            ) : (
              <>
                <div className="ad-tablewrap">
                  <table className="ad-table">
                    <caption className="visually-hidden">Five most recent orders</caption>
                    <thead>
                      <tr>
                        <th scope="col">Order</th>
                        <th scope="col">Status</th>
                        <th scope="col" className="ad-num">
                          Total
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {recentOrders.map((order, idx) => (
                        <tr key={order?.id || order?._id || idx}>
                          <th scope="row" className="ad-ordercell">
                            <span className="ad-orderid">{order?.id || order?.orderId || order?._id || "—"}</span>
                            <span className="ad-orderdate">
                              {formatDay(order?.placedAt || order?.createdAt)}
                            </span>
                          </th>
                          <td>
                            <Tag tone={statusTone(order?.status)}>{statusLabel(order?.status)}</Tag>
                          </td>
                          <td className="ad-num">{formatINR(order?.total || 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <ul className="ad-mlist ad-mlist--orders" aria-label="Recent orders">
                  {recentOrders.map((order, idx) => (
                    <li key={order?.id || order?._id || idx}>
                      <Link to={ROUTES.adminOrders} className="ad-mcard">
                        <span className="ad-mcard__row">
                          <span className="ad-mcard__id">{order?.id || order?.orderId || order?._id || "—"}</span>
                          <Tag tone={statusTone(order?.status)}>{statusLabel(order?.status)}</Tag>
                        </span>
                        <span className="ad-mcard__row ad-mcard__row--sub">
                          <span>{formatDay(order?.placedAt || order?.createdAt)}</span>
                          <span className="ad-mcard__total">{formatINR(order?.total || 0)}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {/* Recent products */}
          <section className="ad-panel" aria-labelledby="ad-products-heading">
            <div className="ad-panel__head">
              <h2 id="ad-products-heading" className="ad-panel__title">
                Recent products
              </h2>
              <Link to={ROUTES.adminProducts} className="ad-panel__link">
                Manage products
              </Link>
            </div>
            {recentProducts.length === 0 ? (
              <AdminEmpty
                title="No products yet"
                text="Add a product to start your catalogue."
                action={
                  <Button as={Link} to={`${ROUTES.adminProducts}/new`} variant="outline" size="sm">
                    Add product
                  </Button>
                }
              />
            ) : (
              <ul className="ad-prodlist">
                {recentProducts.map((product, idx) => (
                  <li key={product?.id || product?.slug || idx}>
                    <Link
                      to={`${ROUTES.adminProducts}/${product?.id}/edit`}
                      className="ad-prodrow"
                    >
                      <img
                        src={getProductThumb(product)}
                        alt=""
                        className="ad-prodrow__thumb"
                        width="48"
                        height="48"
                        loading="lazy"
                      />
                      <span className="ad-prodrow__info">
                        <span className="ad-prodrow__name">{product?.name || "Untitled"}</span>
                        <span className="ad-prodrow__price">{formatINR(product?.price || 0)}</span>
                      </span>
                      <Tag tone={product?.status === "draft" ? "outline" : "eco"}>
                        {product?.status === "draft" ? "Draft" : "Published"}
                      </Tag>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <div className="ad-grid2">
          {/* Low stock */}
          <section className="ad-panel" aria-labelledby="ad-lowstock-heading">
            <div className="ad-panel__head">
              <h2 id="ad-lowstock-heading" className="ad-panel__title">
                Low stock
              </h2>
              <Link to={`${ROUTES.adminProducts}?stock=low`} className="ad-panel__link">
                Manage stock
              </Link>
            </div>
            {lowStock.length === 0 ? (
              <AdminEmpty
                title="Stock looks healthy"
                text={`No product has ${LOW_STOCK_THRESHOLD} or fewer units.`}
                action={
                  <Button as={Link} to={ROUTES.adminProducts} variant="outline" size="sm">
                    View products
                  </Button>
                }
              />
            ) : (
              <ul className="ad-prodlist">
                {lowStock.slice(0, 5).map((product, idx) => {
                  const stock = Number(product?.stock) || 0;
                  return (
                    <li key={product?.id || product?.slug || idx}>
                      <Link
                        to={`${ROUTES.adminProducts}/${product?.id}/edit`}
                        className="ad-prodrow"
                      >
                        <img
                          src={getProductThumb(product)}
                          alt=""
                          className="ad-prodrow__thumb"
                          width="48"
                          height="48"
                          loading="lazy"
                        />
                        <span className="ad-prodrow__info">
                          <span className="ad-prodrow__name">{product?.name || "Untitled"}</span>
                          <span className="ad-prodrow__price">{product?.category || "—"}</span>
                        </span>
                        <Tag tone={stock === 0 ? "outline" : "orange"}>
                          {stock === 0 ? "Out of stock" : `${stock} left`}
                        </Tag>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* New enquiries */}
          <section className="ad-panel" aria-labelledby="ad-enquiries-heading">
            <div className="ad-panel__head">
              <h2 id="ad-enquiries-heading" className="ad-panel__title">
                New enquiries
              </h2>
              <Link to={ROUTES.adminEnquiries} className="ad-panel__link">
                View all
              </Link>
            </div>
            {newEnquiries.length === 0 ? (
              <AdminEmpty
                title="No new enquiries"
                text="Bulk order enquiries submitted on the storefront will appear here."
                action={
                  <Button as={Link} to={ROUTES.adminEnquiries} variant="outline" size="sm">
                    Open enquiries
                  </Button>
                }
              />
            ) : (
              <ul className="ad-prodlist">
                {newEnquiries.slice(0, 4).map((enquiry, idx) => {
                  const payload = enquiry?.payload || enquiry || {};
                  const ref = enquiry?.reference || payload?.reference || `ENQ-${idx + 1}`;
                  return (
                    <li key={ref}>
                      <Link to={ROUTES.adminEnquiries} className="ad-prodrow">
                        <span className="ad-prodrow__thumb ad-prodrow__thumb--badge" aria-hidden="true">
                          {String(payload?.company || ref || "E").slice(0, 1).toUpperCase()}
                        </span>
                        <span className="ad-prodrow__info">
                          <span className="ad-prodrow__name">{payload?.company || ref}</span>
                          <span className="ad-prodrow__price">
                            {ref} · {payload?.productType || "Bulk enquiry"}
                          </span>
                        </span>
                        <Tag tone="tan">New</Tag>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        {/* Backup, restore and reset */}
        <section className="ad-panel" aria-labelledby="ad-backup-heading">
          <div className="ad-panel__head">
            <h2 id="ad-backup-heading" className="ad-panel__title">
              Backup &amp; data
            </h2>
          </div>
          <p className="ad-form__hint">
            Admin changes (products, collections, journal posts, enquiry status and notes) live in this browser.
            Export a JSON backup before clearing site data; import it on another browser to restore. Seed data is
            never overwritten, and orders, carts and the signed-in user are not part of this backup.
          </p>
          <div className="ad-backupbar">
            <Button type="button" variant="primary" onClick={handleExport} disabled={busy}>
              Export backup (JSON)
            </Button>
            <input
              ref={fileRef}
              id="ad-backup-file"
              type="file"
              accept="application/json,.json"
              className="visually-hidden"
              onChange={(e) => handleImportFile(e.target.files?.[0])}
              tabIndex={-1}
            />
            <Button
              type="button"
              variant="outline"
              onClick={() => fileRef.current?.click()}
              disabled={busy}
            >
              Import backup
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => setResetOpen(true)}
              disabled={busy}
            >
              Reset to demo data
            </Button>
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={resetOpen}
        title="Reset to demo data?"
        message="This removes all admin changes in this browser: added or edited products, collections, journal posts, enquiry statuses and notes, and legacy admin drafts. Seed data returns unchanged, and submitted bulk enquiries stay in the list as New. This cannot be undone."
        confirmLabel="Reset to demo data"
        busy={busy}
        onConfirm={handleReset}
        onCancel={() => {
          if (!busy) setResetOpen(false);
        }}
      />
      <AdminToast toast={toast} onClose={clearToast} />
    </>
  );
}
