/**
 * My Orders — WovenHaat
 * Premium order management page with clean cards, expandable details, and responsive design.
 */
import { useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useOrders } from "../context/OrdersContext.jsx";
import { useCart, lineKey } from "../context/CartContext.jsx";
import { ROUTES } from "../constants/routes.js";
import { Button, Container, Tag } from "../components/ui/index.js";
import PageMeta from "../components/PageMeta.jsx";

const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

const STATUS_CONFIG = {
  pending:    { color: "#B8860B", bg: "#FFF8E7", label: "Pending",    icon: "⏳" },
  confirmed:  { color: "#2E86AB", bg: "#E8F4FD", label: "Confirmed",  icon: "✓" },
  processing: { color: "#6A5ACD", bg: "#F0EEFF", label: "Processing", icon: "⚙" },
  shipped:    { color: "#6B4C9A", bg: "#F5F0FA", label: "Shipped",    icon: "📦" },
  delivered:  { color: "#2D7D3A", bg: "#E8F5E9", label: "Delivered",  icon: "✓" },
  cancelled:  { color: "#C0392B", bg: "#FDEDEC", label: "Cancelled",  icon: "✕" },
};

const TIMELINE_STEPS = ["confirmed", "processing", "shipped", "delivered"];

const FILTERS = [
  { key: "all", label: "All" },
  { key: "pending", label: "Pending" },
  { key: "confirmed", label: "Confirmed" },
  { key: "processing", label: "Processing" },
  { key: "shipped", label: "Shipped" },
  { key: "delivered", label: "Delivered" },
  { key: "cancelled", label: "Cancelled" },
];

/* ── Icons ── */
function ChevronDownIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  );
}

function TruckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12h14" />
      <path d="M5 12a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-6a2 2 0 0 0-2-2" />
      <circle cx="14" cy="18" r="2" />
      <circle cx="6" cy="18" r="2" />
    </svg>
  );
}

function CreditCardIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  );
}

function MapPinIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

function TagIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" />
      <line x1="7" y1="7" x2="7.01" y2="7" />
    </svg>
  );
}

function EyeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function RefreshIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M23 4v6h-6" />
      <path d="M1 20v-6h6" />
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="6" x2="6" y2="18" />
      <line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

function StatusBadge({ status }) {
  const cfg = STATUS_CONFIG[status] || { color: "#888", bg: "#eee", label: status };
  return (
    <span className="ord-badge" style={{ background: cfg.bg, color: cfg.color }}>
      {cfg.label}
    </span>
  );
}

function PaymentMethodBadge({ method }) {
  const labels = {
    cod: "Cash on Delivery",
    card: "Credit / Debit Card",
    upi: "UPI",
    netbanking: "Net Banking",
    wallet: "Wallet",
  };
  return (
    <span className="ord-payment-badge">
      <CreditCardIcon />
      {labels[method] || method}
    </span>
  );
}

function Timeline({ status, timeline }) {
  if (status === "cancelled") {
    return (
      <p className="ord-timeline__cancelled">
        <XIcon />
        This order was cancelled.
      </p>
    );
  }
  const currentIdx = TIMELINE_STEPS.indexOf(status);
  return (
    <ol className="ord-timeline" role="list" aria-label="Order timeline">
      {TIMELINE_STEPS.map((step, idx) => {
        const cfg = STATUS_CONFIG[step];
        const done = idx <= currentIdx;
        const stepData = timeline?.find(t => t.status === step);
        return (
          <li key={step} className={`ord-tl-step${done ? " ord-tl-step--done" : ""}`}>
            <span className="ord-tl-step__dot" style={done ? { background: cfg.color, borderColor: cfg.color } : {}}>
              {done && <CheckIcon />}
            </span>
            <div className="ord-tl-step__content">
              <span className="ord-tl-step__label">{cfg.label}</span>
              {stepData && (
                <time className="ord-tl-step__time" dateTime={stepData.time}>
                  {new Date(stepData.time).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                </time>
              )}
            </div>
            {idx < TIMELINE_STEPS.length - 1 && (
              <span className="ord-tl-step__line" style={done && idx < currentIdx ? { background: cfg.color } : {}} />
            )}
          </li>
        );
      })}
    </ol>
  );
}

function OrderCard({ order, onReorder, onCancel }) {
  const [open, setOpen] = useState(false);
  const itemCount = order.items?.length || 0;

  return (
    <motion.article
      className="ord-card"
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
    >
      <header className="ord-card__head">
        <div className="ord-card__meta">
          <div className="ord-card__id-row">
            <span className="ord-card__id">Order <strong>{order.id}</strong></span>
            {order.trackingNumber && (
              <span className="ord-card__tracking">
                <TagIcon />
                Tracking: <strong>{order.trackingNumber}</strong>
              </span>
            )}
          </div>
          <div className="ord-card__date-row">
            <span className="ord-card__date">
              <CalendarIcon />
              {new Date(order.createdAt || order.placedAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
            </span>
            {order.estimatedDelivery && order.status !== "cancelled" && order.status !== "delivered" && (
              <span className="ord-card__eta">
                <TruckIcon />
                Est. delivery: <strong>{new Date(order.estimatedDelivery).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</strong>
              </span>
            )}
          </div>
        </div>
        <div className="ord-card__right">
          <StatusBadge status={order.status} />
          <div className="ord-card__total-wrap">
            <span className="ord-card__total-label">Total</span>
            <span className="ord-card__total">{fmt(order.total)}</span>
          </div>
          <button
            className="ord-card__toggle"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            aria-label={open ? "Collapse order details" : "Expand order details"}
          >
            <span className="ord-card__chevron" style={{ transform: open ? "rotate(180deg)" : "rotate(0)" }}>
              <ChevronDownIcon />
            </span>
          </button>
        </div>
      </header>

      <div className="ord-card__preview">
        <div className="ord-card__items-preview">
          {order.items?.slice(0, 2).map((item, idx) => (
            <div key={lineKey(item) || idx} className="ord-preview-item">
              <img src={item.image} alt={item.name} className="ord-preview-img" loading="lazy" />
              <div className="ord-preview-info">
                <span className="ord-preview-name">{item.name}</span>
                <span className="ord-preview-meta">
                  Qty: {item.qty} · {fmt(item.price)} each
                </span>
              </div>
            </div>
          ))}
          {itemCount > 2 && (
            <span className="ord-preview-more">+{itemCount - 2} more item{itemCount > 3 ? "s" : ""}</span>
          )}
        </div>
        <div className="ord-card__payment-preview">
          <PaymentMethodBadge method={order.paymentMethod} />
        </div>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3, ease: "easeInOut" }}
            className="ord-card__details"
          >
            <div className="ord-card__details-inner">
              <section className="ord-section" aria-labelledby="timeline-heading">
                <h3 id="timeline-heading" className="ord-section__title">Order Timeline</h3>
                <Timeline status={order.status} timeline={order.timeline} />
              </section>

              <section className="ord-section" aria-labelledby="items-heading">
                <h3 id="items-heading" className="ord-section__title">Items Ordered</h3>
                <ul className="ord-items" role="list">
                  {order.items?.map((item) => (
                    <li key={lineKey(item)} className="ord-item">
                      <div className="ord-item__thumb">
                        {item.image ? (
                          <img src={item.image} alt={item.name} loading="lazy" />
                        ) : (
                          <span className="ord-item__placeholder">–</span>
                        )}
                      </div>
                      <div className="ord-item__info">
                        <p className="ord-item__name">{item.name}</p>
                        {item.variant && <p className="ord-item__var">{item.variant}</p>}
                        {item.size && <p className="ord-item__var">Size: {item.size}</p>}
                        <p className="ord-item__meta">Qty: {item.qty} · {fmt(item.price)} each</p>
                      </div>
                      <span className="ord-item__total">{fmt(item.price * item.qty)}</span>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="ord-section" aria-labelledby="summary-heading">
                <h3 id="summary-heading" className="ord-section__title">Order Summary</h3>
                <div className="ord-summary">
                  <div className="ord-summary__line"><span>Subtotal</span><span>{fmt(order.subtotal)}</span></div>
                  <div className="ord-summary__line">
                    <span>Shipping</span>
                    <span>{order.shippingCost === 0 ? <span className="ord-summary__free">FREE</span> : fmt(order.shippingCost)}</span>
                  </div>
                  {order.discount && order.discount > 0 && (
                    <div className="ord-summary__line ord-summary__line--discount">
                      <span>Discount</span>
                      <span className="ord-summary__discount">−{fmt(order.discount)}</span>
                    </div>
                  )}
                  <div className="ord-summary__line ord-summary__line--total"><span>Total</span><span>{fmt(order.total)}</span></div>
                </div>
              </section>

              {order.shippingAddress && (
                <section className="ord-section" aria-labelledby="shipping-heading">
                  <h3 id="shipping-heading" className="ord-section__title">
                    <MapPinIcon />
                    Shipping Address
                  </h3>
                  <address className="ord-addr">
                    <p className="ord-addr__val">
                      {order.shippingAddress.fullName}<br />
                      {order.shippingAddress.address1}
                      {order.shippingAddress.address2 ? `, ${order.shippingAddress.address2}` : ""}<br />
                      {order.shippingAddress.city}, {order.shippingAddress.state} – {order.shippingAddress.pincode}<br />
                      {order.shippingAddress.phone && <span>Phone: {order.shippingAddress.phone}</span>}
                    </p>
                  </address>
                </section>
              )}

              {order.billingAddress && (
                <section className="ord-section" aria-labelledby="billing-heading">
                  <h3 id="billing-heading" className="ord-section__title">
                    <MapPinIcon />
                    Billing Address
                  </h3>
                  <address className="ord-addr">
                    <p className="ord-addr__val">
                      {order.billingAddress.fullName}<br />
                      {order.billingAddress.address1}
                      {order.billingAddress.address2 ? `, ${order.billingAddress.address2}` : ""}<br />
                      {order.billingAddress.city}, {order.billingAddress.state} – {order.billingAddress.pincode}
                    </p>
                  </address>
                </section>
              )}

              <section className="ord-section" aria-labelledby="payment-heading">
                <h3 id="payment-heading" className="ord-section__title">
                  <CreditCardIcon />
                  Payment Information
                </h3>
                <div className="ord-payment-info">
                  <div className="ord-payment-info__row">
                    <span className="ord-payment-info__label">Method</span>
                    <span className="ord-payment-info__value">
                      <PaymentMethodBadge method={order.paymentMethod} />
                    </span>
                  </div>
                  <div className="ord-payment-info__row">
                    <span className="ord-payment-info__label">Status</span>
                    <span className="ord-payment-info__value">
                      {order.paymentStatus === "paid" ? (
                        <Tag tone="eco">Paid</Tag>
                      ) : order.paymentStatus === "pending" ? (
                        <Tag tone="tan">Pending</Tag>
                      ) : order.paymentStatus === "failed" ? (
                        <Tag tone="coral">Failed</Tag>
                      ) : (
                        <Tag tone="outline">—</Tag>
                      )}
                    </span>
                  </div>
                </div>
              </section>

              <footer className="ord-card__actions">
                {order.status === "delivered" && (
                  <Button onClick={() => onReorder(order.items)} variant="outline" size="sm">
                    <RefreshIcon /> Reorder
                  </Button>
                )}
                {["pending", "confirmed"].includes(order.status) && (
                  <button className="ord-cancel-btn" id={`cancel-${order.id}`} onClick={() => onCancel?.(order.id)}>Cancel Order</button>
                )}
                <Button variant="ghost" size="sm">
                  <EyeIcon /> View Details
                </Button>
                {order.trackingNumber && order.status !== "cancelled" && order.status !== "delivered" && (
                  <Button variant="primary" size="sm">
                    <TruckIcon /> Track Order
                  </Button>
                )}
              </footer>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.article>
  );
}

export default function OrdersPage() {
  const { orders, cancelOrder } = useOrders();
  const { addItem } = useCart();
  const [filter, setFilter] = useState("all");

  const filtered = useMemo(() =>
    filter === "all" ? orders : orders.filter((o) => o.status === filter),
    [orders, filter]
  );

  const filterCounts = useMemo(() => {
    const counts = {};
    orders.forEach((o) => {
      counts[o.status] = (counts[o.status] || 0) + 1;
    });
    return counts;
  }, [orders]);

  const handleReorder = (items) => items.forEach((i) => addItem({
    slug: i.slug,
    name: i.name,
    price: i.price,
    image: i.image,
    variant: i.variant,
    stock: 99
  }, i.qty || 1, i.size));

  const handleCancel = (orderId) => {
    if (window.confirm("Are you sure you want to cancel this order?")) {
      cancelOrder(orderId);
    }
  };

  const totalOrders = orders.length;
  const filteredCount = filtered.length;

  return (
    <>
      <PageMeta title="My Orders — WovenHaat" description="Track and manage your WovenHaat orders." />
      <div className="ord-page">
        <Container>
          {/* Page Header */}
          <header className="ord-head">
            <div className="ord-head__content">
              <h1 className="ord-head__title">My Orders</h1>
              <p className="ord-head__subtitle">Track and manage your recent purchases.</p>
            </div>
            {totalOrders > 0 && (
              <div className="ord-head__badge">
                <span className="ord-head__count">{totalOrders} total order{totalOrders !== 1 ? "s" : ""}</span>
              </div>
            )}
          </header>

          {totalOrders === 0 ? (
            /* Empty State */
            <div className="ord-empty">
              <div className="ord-empty__icon">
                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M12 2l9 4.5v9L12 20l-9-4.5v-9L12 2z"/><polyline points="12 20 12 11"/><line x1="3" y1="6.5" x2="21" y2="6.5"/>
                </svg>
              </div>
              <h2 className="ord-empty__title">No orders yet</h2>
              <p className="ord-empty__sub">Once you place an order, you can track it here.</p>
              <Button as={Link} to={ROUTES.shop} arrow variant="primary" size="lg">
                Start Shopping
              </Button>
            </div>
          ) : (
            <>
              {/* Status Filters */}
              <nav className="ord-filters" role="group" aria-label="Filter orders by status">
                {FILTERS.map((f) => {
                  const count = f.key === "all" ? totalOrders : filterCounts[f.key] || 0;
                  const isActive = filter === f.key;
                  return (
                    <button
                      key={f.key}
                      className={`ord-filter${isActive ? " is-active" : ""}`}
                      onClick={() => setFilter(f.key)}
                      id={`ord-filter-${f.key}`}
                      aria-pressed={isActive}
                    >
                      <span className="ord-filter__label">{f.label}</span>
                      {count > 0 && <span className="ord-filter__count">{count}</span>}
                    </button>
                  );
                })}
              </nav>

              {/* Results Info */}
              <div className="ord-results-info" aria-live="polite">
                {filteredCount === 0 ? (
                  <p>No {filter === "all" ? "" : filter} orders found.</p>
                ) : (
                  <p>Showing {filteredCount} of {totalOrders} order{totalOrders !== 1 ? "s" : ""}</p>
                )}
              </div>

              {/* Order List */}
              <div className="ord-list" role="list">
                <AnimatePresence mode="popLayout">
                  {filteredCount === 0 ? (
                    <motion.div
                      key="empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="ord-none"
                    >
                      No {filter === "all" ? "" : filter} orders found.
                    </motion.div>
                  ) : (
                    filtered.map((o) => (
                      <OrderCard key={o.id} order={o} onReorder={handleReorder} onCancel={handleCancel} />
                    ))
                  )}
                </AnimatePresence>
              </div>
            </>
          )}
        </Container>
      </div>
    </>
  );
}