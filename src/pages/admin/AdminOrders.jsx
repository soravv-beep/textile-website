/**
 * Admin Orders — list, filter, sort, detail and status updates.
 * Reads orders from OrdersContext (wovenhaat_orders) and uses updateStatus,
 * so the customer-facing /orders page reflects each change.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";

import PageMeta from "../../components/PageMeta.jsx";
import { Button, Modal, Tag } from "../../components/ui/index.js";
import { ROUTES } from "../../constants/routes.js";
import { formatINR } from "../../utils/format.js";
import { STATUS_LABELS, useOrders } from "../../context/OrdersContext.jsx";
import { useAuth } from "../../context/AuthContext.jsx";
import { AdminEmpty, AdminPageHeader, AdminToast } from "./AdminShared.jsx";
import { useAdminToast } from "./useAdminToast.js";

const STATUS_ORDER = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];

const STATUS_TAG_TONES = {
  pending: "tan",
  confirmed: "tan",
  processing: "orange",
  shipped: "coral",
  delivered: "eco",
  cancelled: "outline",
  out_for_delivery: "coral",
  returned: "outline"
};

const PAYMENT_LABELS = {
  card: "Credit / Debit card",
  cod: "Cash on delivery",
  upi: "UPI",
  netbanking: "Net banking",
  wallet: "Wallet"
};

function statusLabel(status) {
  return STATUS_LABELS[status] || status || "—";
}

function formatDate(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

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

function OrderStatusTag({ status }) {
  return <Tag tone={STATUS_TAG_TONES[status] || "outline"}>{statusLabel(status)}</Tag>;
}

export default function AdminOrders() {
  const { user } = useAuth();
  const { orders: customerOrders, adminOrders, fetchAdminOrders, updateStatus } = useOrders();
  const orders = useMemo(() => {
    const src = user?.role === "admin" && Array.isArray(adminOrders) ? adminOrders : customerOrders;
    return Array.isArray(src) ? src.filter(Boolean) : [];
  }, [user?.role, adminOrders, customerOrders]);
  const { toast, showToast, clearToast } = useAdminToast();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [sortBy, setSortBy] = useState("newest");
  const [activeId, setActiveId] = useState(null);
  const [nextStatus, setNextStatus] = useState("");
  const [detailHeadingId] = useState("ad-order-detail-title");
  const headingRef = useRef(null);

  useEffect(() => {
    if (user?.role === "admin") {
      fetchAdminOrders();
    }
  }, [user?.role, fetchAdminOrders]);

  const statusOptions = useMemo(() => {
    const set = new Set(STATUS_ORDER);
    orders.forEach((o) => o.status && set.add(o.status));
    return Array.from(set);
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = orders.filter((order) => {
      if (statusFilter !== "All" && order.status !== statusFilter) return false;
      if (!q) return true;
      const addr = order.shippingAddress || {};
      const hay = `${order.id} ${addr.fullName || ""} ${addr.phone || ""} ${addr.email || ""} ${addr.city || ""}`.toLowerCase();
      return hay.includes(q);
    });
    const sorted = [...list];
    sorted.sort((a, b) => {
      const at = new Date(a.placedAt || a.createdAt || 0).getTime();
      const bt = new Date(b.placedAt || b.createdAt || 0).getTime();
      return sortBy === "oldest" ? at - bt : bt - at;
    });
    return sorted;
  }, [orders, search, statusFilter, sortBy]);

  const activeOrder = activeId ? orders.find((o) => o.id === activeId) || null : null;

  useEffect(() => {
    if (activeOrder) {
      setNextStatus(activeOrder.status || "pending");
    }
  }, [activeOrder?.id, activeOrder?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const openOrder = (order) => {
    setActiveId(order.id);
    setNextStatus(order.status || "pending");
  };

  const closeOrder = () => {
    setActiveId(null);
    window.requestAnimationFrame(() => {
      if (headingRef.current) headingRef.current.focus();
    });
  };

  const handleUpdateStatus = (event) => {
    event.preventDefault();
    if (!activeOrder || !nextStatus || nextStatus === activeOrder.status) {
      showToast("Choose a different status to update this order.", "error");
      return;
    }
    updateStatus(activeOrder.id, nextStatus);
    showToast(`Order ${activeOrder.id} marked ${statusLabel(nextStatus)}. /orders shows this change.`);
  };

  const totalValue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== "cancelled")
        .reduce((sum, o) => sum + (Number(o.total) || 0), 0),
    [orders]
  );

  return (
    <>
      <PageMeta title="Orders — Admin | WovenHaat" description="Review and update customer orders." />
      <AdminPageHeader
        title="Orders"
        subtitle={`${orders.length} order${orders.length === 1 ? "" : "s"} · ${formatINR(totalValue)} value (excluding cancelled).`}
        actions={
          <Button as={Link} to={ROUTES.adminDashboard} variant="outline" size="sm">
            Back to dashboard
          </Button>
        }
      />

      <section className="ad-panel" aria-labelledby="ad-orders-list-heading">
        <h2 id="ad-orders-list-heading" className="visually-hidden">
          Order list
        </h2>
        <h2 ref={headingRef} id="ad-orders-heading" className="ad-sr-heading" tabIndex={-1}>
          Order list
        </h2>

        <div className="ad-toolbar" role="search">
          <div className="ad-field ad-field--grow">
            <label htmlFor="ad-ord-search" className="ad-sr-label">
              Search orders
            </label>
            <input
              id="ad-ord-search"
              type="search"
              className="ad-input"
              placeholder="Search order ID, customer name or phone…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="ad-field">
            <label htmlFor="ad-ord-status" className="ad-sr-label">
              Filter by status
            </label>
            <select
              id="ad-ord-status"
              className="ad-input ad-input--select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="All">All statuses</option>
              {statusOptions.map((status) => (
                <option key={status} value={status}>
                  {statusLabel(status)}
                </option>
              ))}
            </select>
          </div>
          <div className="ad-field">
            <label htmlFor="ad-ord-sort" className="ad-sr-label">
              Sort by date
            </label>
            <select
              id="ad-ord-sort"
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
            title={orders.length === 0 ? "No orders yet" : "No orders match these filters"}
            text={
              orders.length === 0
                ? "Orders placed on the storefront will appear here."
                : "Try a different search, status or sort."
            }
            action={
              orders.length === 0 ? (
                <Button as={Link} to={ROUTES.shop} variant="primary" size="sm">
                  Go to shop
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
                <caption className="visually-hidden">Orders</caption>
                <thead>
                  <tr>
                    <th scope="col">Order</th>
                    <th scope="col">Customer</th>
                    <th scope="col">Placed</th>
                    <th scope="col" className="ad-num">
                      Total
                    </th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((order) => {
                    const addr = order.shippingAddress || {};
                    const itemCount = (order.items || []).reduce((n, item) => n + (Number(item.qty) || 1), 0);
                    return (
                      <tr key={order.id}>
                        <th scope="row" className="ad-ordercell">
                          <span className="ad-ordercell__id">{order.id}</span>
                          <span className="ad-ordercell__sub">
                            {itemCount} item{itemCount === 1 ? "" : "s"}
                          </span>
                        </th>
                        <td>
                          <span className="ad-ordercell__id">{addr.fullName || "Guest"}</span>
                          <span className="ad-ordercell__sub">
                            {[addr.city, addr.phone].filter(Boolean).join(" · ") || "—"}
                          </span>
                        </td>
                        <td>{formatDate(order.placedAt || order.createdAt)}</td>
                        <td className="ad-num">{formatINR(order.total || 0)}</td>
                        <td>
                          <OrderStatusTag status={order.status} />
                        </td>
                        <td>
                          <div className="ad-rowactions">
                            <button type="button" className="ad-linkbtn" onClick={() => openOrder(order)}>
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

            <ul className="ad-mlist ad-mlist--products-admin" aria-label="Orders">
              {filtered.map((order) => {
                const addr = order.shippingAddress || {};
                const itemCount = (order.items || []).reduce((n, item) => n + (Number(item.qty) || 1), 0);
                return (
                  <li key={order.id}>
                    <article className="ad-mcard ad-mcard--manage">
                      <div className="ad-mcard__grow">
                        <span className="ad-mcard__title">{order.id}</span>
                        <span className="ad-mcard__meta">
                          {addr.fullName || "Guest"} · {formatDate(order.placedAt || order.createdAt)} · {itemCount}{" "}
                          item{itemCount === 1 ? "" : "s"}
                        </span>
                        <span className="ad-mcard__tags">
                          <OrderStatusTag status={order.status} />
                          <Tag tone="outline">{formatINR(order.total || 0)}</Tag>
                        </span>
                      </div>
                      <div className="ad-rowactions">
                        <button type="button" className="ad-linkbtn" onClick={() => openOrder(order)}>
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
        open={!!activeOrder}
        onClose={closeOrder}
        title={activeOrder ? `Order ${activeOrder.id}` : "Order"}
      >
        {activeOrder && (
          <div className="ad-orderdetail">
            <div className="ad-orderdetail__top">
              <OrderStatusTag status={activeOrder.status} />
              <span className="ad-orderdetail__date">
                Placed {formatDateTime(activeOrder.placedAt || activeOrder.createdAt)}
              </span>
            </div>

            <section aria-labelledby={detailHeadingId}>
              <h3 id={detailHeadingId} className="ad-orderdetail__heading">
                Items
              </h3>
              <ul className="ad-orderitems">
                {(activeOrder.items || []).map((item, index) => (
                  <li key={`${item.slug || item.name}-${index}`} className="ad-orderitem">
                    {item.image ? (
                      <img src={item.image} alt="" width="40" height="40" className="ad-prodcell__thumb" />
                    ) : (
                      <span className="ad-prodcell__thumb ad-prodcell__thumb--empty" aria-hidden="true" />
                    )}
                    <span className="ad-orderitem__text">
                      <span className="ad-orderitem__name">{item.name}</span>
                      <span className="ad-orderitem__meta">
                        Qty {item.qty || 1}
                        {item.size ? ` · ${item.size}` : ""} · {formatINR(item.price || 0)} each
                      </span>
                    </span>
                    <span className="ad-orderitem__total">
                      {formatINR((Number(item.price) || 0) * (Number(item.qty) || 1))}
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            <div className="ad-orderdetail__cols">
              <section aria-labelledby="ad-ord-address">
                <h3 id="ad-ord-address" className="ad-orderdetail__heading">
                  Shipping address
                </h3>
                {activeOrder.shippingAddress ? (
                  <address className="ad-address">
                    {activeOrder.shippingAddress.fullName}
                    <br />
                    {activeOrder.shippingAddress.address1}
                    {activeOrder.shippingAddress.address2 ? `, ${activeOrder.shippingAddress.address2}` : ""}
                    <br />
                    {activeOrder.shippingAddress.city}, {activeOrder.shippingAddress.state} –{" "}
                    {activeOrder.shippingAddress.pincode}
                    <br />
                    {activeOrder.shippingAddress.phone && <>Phone: {activeOrder.shippingAddress.phone}</>}
                  </address>
                ) : (
                  <p>No address saved.</p>
                )}
              </section>

              <section aria-labelledby="ad-ord-payment">
                <h3 id="ad-ord-payment" className="ad-orderdetail__heading">
                  Payment &amp; total
                </h3>
                <p className="ad-orderdetail__pay">
                  {PAYMENT_LABELS[activeOrder.paymentMethod] || activeOrder.paymentMethod || "—"}
                  {activeOrder.paymentStatus ? ` · ${activeOrder.paymentStatus}` : ""}
                </p>
                <dl className="ad-totals">
                  <div>
                    <dt>Subtotal</dt>
                    <dd>{formatINR(activeOrder.subtotal ?? activeOrder.total ?? 0)}</dd>
                  </div>
                  <div>
                    <dt>Shipping</dt>
                    <dd>{formatINR(activeOrder.shippingCost ?? 0)}</dd>
                  </div>
                  {Number(activeOrder.discount) > 0 && (
                    <div>
                      <dt>Discount</dt>
                      <dd>−{formatINR(activeOrder.discount)}</dd>
                    </div>
                  )}
                  <div className="ad-totals__grand">
                    <dt>Total</dt>
                    <dd>{formatINR(activeOrder.total ?? 0)}</dd>
                  </div>
                </dl>
              </section>
            </div>

            <section aria-labelledby="ad-ord-timeline">
              <h3 id="ad-ord-timeline" className="ad-orderdetail__heading">
                Status timeline
              </h3>
              <ol className="ad-timeline">
                {(activeOrder.timeline || []).map((entry, index) => (
                  <li key={`${entry.status}-${entry.time}-${index}`} className="ad-timeline__item">
                    <span className="ad-timeline__dot" aria-hidden="true" />
                    <span className="ad-timeline__text">
                      <strong>{entry.label || statusLabel(entry.status)}</strong>
                      <span className="ad-timeline__time">{formatDateTime(entry.time)}</span>
                    </span>
                  </li>
                ))}
                {(!activeOrder.timeline || activeOrder.timeline.length === 0) && (
                  <li className="ad-timeline__empty">No status changes recorded yet.</li>
                )}
              </ol>
            </section>

            <form className="ad-orderstatus" onSubmit={handleUpdateStatus}>
              <div className="ad-field ad-field--grow">
                <label htmlFor="ad-ord-newstatus" className="field__label">
                  Update status
                </label>
                <select
                  id="ad-ord-newstatus"
                  className="ad-input ad-input--select"
                  value={nextStatus}
                  onChange={(e) => setNextStatus(e.target.value)}
                >
                  {statusOptions.map((status) => (
                    <option key={status} value={status}>
                      {statusLabel(status)}
                    </option>
                  ))}
                </select>
                <p className="field__hint">A timestamp is added to the timeline with each change.</p>
              </div>
              <Button type="submit" variant="primary" disabled={nextStatus === activeOrder.status}>
                Update status
              </Button>
            </form>
          </div>
        )}
      </Modal>

      <AdminToast toast={toast} onClose={clearToast} />
    </>
  );
}
