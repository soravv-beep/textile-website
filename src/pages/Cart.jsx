/**
 * Cart Page — WovenHaat
 * Premium redesign: large product images, spacious cards, maroon/cream theme
 */
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useCart, lineKey } from "../context/CartContext.jsx";
import { useWishlist } from "../context/WishlistContext.jsx";
import { useAuth } from "../context/AuthContext.jsx";
import { ROUTES } from "../constants/routes.js";
import { Button, Container } from "../components/ui/index.js";
import PageMeta from "../components/PageMeta.jsx";

const SHIPPING_THRESHOLD = 999;
const SHIPPING_COST = 99;
const PROMO_CODES = { HAAT10: 10, WEAVE20: 20, FIRST15: 15 };

const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

/* ── Icons ── */
function HeartIcon({ filled }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
    </svg>
  );
}
function ShieldIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>
    </svg>
  );
}
function RefreshIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M23 4v6h-6"/><path d="M1 20v-6h6"/>
      <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"/>
    </svg>
  );
}
function LeafIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/>
    </svg>
  );
}
function TagIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/>
    </svg>
  );
}

/* ── Promo code box ── */
function PromoBox({ onApply, discountPct, code, onRemove }) {
  const [input, setInput] = useState("");
  const [error, setError] = useState("");

  const handleApply = () => {
    const upper = input.trim().toUpperCase();
    if (PROMO_CODES[upper] !== undefined) {
      onApply(upper, PROMO_CODES[upper]);
      setError(""); setInput("");
    } else {
      setError("Invalid code. Try HAAT10, WEAVE20 or FIRST15.");
    }
  };

  if (discountPct > 0 && code) return (
    <div className="cart-promo-applied">
      <TagIcon />
      <span><strong>{code}</strong> — {discountPct}% discount applied</span>
      <button className="cart-promo-applied__remove" onClick={onRemove}>Remove</button>
    </div>
  );

  return (
    <div className="cart-promo-box">
      <label className="cart-promo-box__label">
        <TagIcon /> Have a promo code?
      </label>
      <div className="cart-promo-box__row">
        <input
          className={`cart-promo-box__input${error ? " is-err" : ""}`}
          placeholder="e.g. HAAT10 or WEAVE20"
          value={input}
          onChange={(e) => { setInput(e.target.value); setError(""); }}
          onKeyDown={(e) => e.key === "Enter" && handleApply()}
          aria-label="Enter promo code"
          id="promo-input"
        />
        <button className="cart-promo-box__apply" onClick={handleApply} id="promo-apply">Apply</button>
      </div>
      {error && <p className="cart-promo-box__err" role="alert">{error}</p>}
    </div>
  );
}

/* ── Shipping progress bar ── */
function ShippingProgress({ subtotal }) {
  const pct = Math.min(100, (subtotal / SHIPPING_THRESHOLD) * 100);
  const remaining = SHIPPING_THRESHOLD - subtotal;
  return (
    <div className="cart-ship-bar">
      <div className="cart-ship-bar__text">
        {subtotal >= SHIPPING_THRESHOLD ? (
          <>
            <span className="cart-ship-bar__tag">FREE SHIPPING</span>
            You qualify for free shipping on this order!
          </>
        ) : (
          <>
            Add <strong>{fmt(remaining)}</strong> more to unlock <strong>FREE shipping</strong>
          </>
        )}
      </div>
      <div className="cart-ship-bar__track">
        <div className="cart-ship-bar__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/* ── Cart item card — LARGE premium design ── */
function CartItemCard({ item, onQtyChange, onRemove, onMoveToWishlist, isInWishlist }) {
  const rowKey = lineKey(item);
  const lineTotal = item.price * item.qty;

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: -24, scale: 0.97 }}
      transition={{ duration: 0.26 }}
      className="cart-card"
    >
      {/* ── Product image — large, prominent ── */}
      <Link to={`/product/${item.slug}`} className="cart-card__img-link" tabIndex={-1} aria-hidden="true">
        <div className="cart-card__img-wrap">
          {item.image
            ? <img src={item.image} alt={item.name} loading="lazy" className="cart-card__img" />
            : <div className="cart-card__img-ph">–</div>
          }
        </div>
      </Link>

      {/* ── Product info ── */}
      <div className="cart-card__body">
        {/* Top row: name + unit price */}
        <div className="cart-card__top">
          <div className="cart-card__info">
            <Link to={`/product/${item.slug}`} className="cart-card__name">{item.name}</Link>
            {item.variant && <p className="cart-card__meta">{item.variant}</p>}
            {item.size    && <p className="cart-card__meta">Size: {item.size}</p>}
            <p className="cart-card__unit-price">{fmt(item.price)} <span>/ piece</span></p>
          </div>

          {/* Line total — desktop right */}
          <div className="cart-card__line-total">
            <span className="cart-card__line-total__label">Total</span>
            <span className="cart-card__line-total__value">{fmt(lineTotal)}</span>
          </div>
        </div>

        {/* Middle row: actions + qty */}
        <div className="cart-card__mid">
          {/* Save / Remove */}
          <div className="cart-card__actions">
            <button
              className={`cart-card__action-btn${isInWishlist ? " is-saved" : ""}`}
              onClick={() => onMoveToWishlist(item)}
              id={`cart-wl-${rowKey}`}
              title={isInWishlist ? "Remove from wishlist" : "Save for later"}
            >
              <HeartIcon filled={isInWishlist} />
              <span>{isInWishlist ? "Saved" : "Save for Later"}</span>
            </button>

            <span className="cart-card__sep" aria-hidden="true"/>

            <button
              className="cart-card__action-btn cart-card__action-btn--remove"
              onClick={() => onRemove(item.slug, item.size)}
              id={`cart-remove-${rowKey}`}
              title="Remove from cart"
            >
              <TrashIcon />
              <span>Remove</span>
            </button>
          </div>

          {/* Qty stepper */}
          <div className="cart-card__qty-block">
            <span className="cart-card__qty-label">Qty</span>
            <div className="cart-card__qty">
              <button
                className="cart-card__qty-btn"
                onClick={() => onQtyChange(item.slug, item.qty - 1, item.size)}
                disabled={item.qty <= 1}
                aria-label="Decrease quantity"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/></svg>
              </button>
              <span className="cart-card__qty-num">{item.qty}</span>
              <button
                className="cart-card__qty-btn"
                onClick={() => onQtyChange(item.slug, item.qty + 1, item.size)}
                disabled={item.qty >= (item.stock || 99)}
                aria-label="Increase quantity"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
              </button>
            </div>
          </div>
        </div>

        {/* Mobile line total */}
        <div className="cart-card__line-total-mobile">
          <span>Item total:</span>
          <strong>{fmt(lineTotal)}</strong>
        </div>
      </div>
    </motion.div>
  );
}

/* ── Empty cart ── */
function EmptyCart() {
  return (
    <motion.div className="cart-empty" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }}>
      <div className="cart-empty__icon">
        <svg width="72" height="72" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/>
          <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6"/>
        </svg>
      </div>
      <h2 className="cart-empty__title">Your cart is empty</h2>
      <p className="cart-empty__sub">Browse our handwoven collection and find something you love.</p>
      <Button as={Link} to={ROUTES.shop} arrow id="cart-shop-btn">Explore Collection</Button>
    </motion.div>
  );
}

/* ── Main page ── */
export default function CartPage() {
  const { items, removeItem, updateQty, clear, count } = useCart();
  const { isAuthenticated } = useAuth();
  const { items: wishlistItems, addItem: addToWishlist, remove: removeFromWishlist } = useWishlist();
  const navigate = useNavigate();
  const [discountPct, setDiscountPct] = useState(0);
  const [promoCode, setPromoCode] = useState("");

  const subtotal    = items.reduce((s, i) => s + i.price * i.qty, 0);
  const discountAmt = Math.round((subtotal * discountPct) / 100);
  const shippingCost= subtotal - discountAmt >= SHIPPING_THRESHOLD ? 0 : SHIPPING_COST;
  const total       = subtotal - discountAmt + shippingCost;
  const savings     = discountAmt + (shippingCost === 0 && subtotal > 0 ? SHIPPING_COST : 0);

  const handleMoveToWishlist = (item) => {
    if (!isAuthenticated) { navigate(ROUTES.login, { state: { from: ROUTES.cart } }); return; }
    const inWl = wishlistItems.some((w) => w.slug === item.slug);
    if (inWl) removeFromWishlist(item.slug);
    else { addToWishlist(item); removeItem(item.slug, item.size); }
  };

  const isInWishlist = (slug) => wishlistItems.some((w) => w.slug === slug);

  return (
    <>
      <PageMeta title="Cart — WovenHaat" description="Review your handwoven textile selections before checkout." />

      <div className="cart-page">
        <Container>

          {/* Page heading */}
          <div className="cart-heading">
            <div>
              <h1 className="cart-heading__title">
                Shopping Cart
                {count > 0 && <span className="cart-heading__count">({count} {count === 1 ? "item" : "items"})</span>}
              </h1>
              <p className="cart-heading__sub">Review and manage your handwoven selections</p>
            </div>
            {items.length > 0 && (
              <button className="cart-heading__clear" onClick={clear} id="cart-clear">
                Clear all
              </button>
            )}
          </div>

          {items.length === 0 ? <EmptyCart /> : (
            <div className="cart-layout">

              {/* ═══ LEFT — Items column ═══ */}
              <div className="cart-items-col">

                {/* Shipping bar */}
                <ShippingProgress subtotal={subtotal - discountAmt} />

                {/* Product cards */}
                <div className="cart-items-list">
                  <AnimatePresence>
                    {items.map((item) => (
                      <CartItemCard
                        key={lineKey(item)}
                        item={item}
                        onQtyChange={updateQty}
                        onRemove={removeItem}
                        onMoveToWishlist={handleMoveToWishlist}
                        isInWishlist={isInWishlist(item.slug)}
                      />
                    ))}
                  </AnimatePresence>
                </div>

                {/* Savings strip */}
                {savings > 0 && (
                  <div className="cart-savings-strip">
                    <TagIcon />
                    You are saving <strong>{fmt(savings)}</strong> on this order
                  </div>
                )}
              </div>

              {/* ═══ RIGHT — Order summary ═══ */}
              <aside className="cart-summary">
                <h2 className="cart-summary__title">Order Summary</h2>

                {/* Promo */}
                <PromoBox
                  onApply={(code, pct) => { setPromoCode(code); setDiscountPct(pct); }}
                  discountPct={discountPct}
                  code={promoCode}
                  onRemove={() => { setPromoCode(""); setDiscountPct(0); }}
                />

                {/* Price lines */}
                <div className="cart-summary__lines">
                  <div className="cart-summary__line">
                    <span>Subtotal ({count} {count === 1 ? "item" : "items"})</span>
                    <span>{fmt(subtotal)}</span>
                  </div>
                  {discountAmt > 0 && (
                    <div className="cart-summary__line cart-summary__line--disc">
                      <span>Promo discount ({promoCode})</span>
                      <span>− {fmt(discountAmt)}</span>
                    </div>
                  )}
                  <div className="cart-summary__line">
                    <span>Shipping</span>
                    <span>
                      {shippingCost === 0
                        ? <span className="cart-summary__free">FREE</span>
                        : fmt(shippingCost)
                      }
                    </span>
                  </div>
                  <div className="cart-summary__divider" />
                  <div className="cart-summary__line cart-summary__line--total">
                    <span>Total</span>
                    <span>{fmt(total)}</span>
                  </div>
                  {savings > 0 && (
                    <div className="cart-summary__line cart-summary__line--saving">
                      <span>Your savings</span>
                      <span>{fmt(savings)}</span>
                    </div>
                  )}
                </div>

                {/* Checkout button */}
                <Link to={ROUTES.checkout} className="cart-checkout-btn" id="cart-checkout-btn">
                  Proceed to Checkout
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>
                  </svg>
                </Link>

                {/* Golden Pay button */}
                <Link to={ROUTES.checkout} className="cart-pay-gold-btn" id="cart-pay-gold-btn">
                  Pay {fmt(total)}
                </Link>

                {/* Mobile sticky pay bar */}
                <div className="cart-pay-bar">
                  <div className="cart-pay-bar__total">
                    <span>Pay</span>
                    <strong>{fmt(total)}</strong>
                  </div>
                  <Link to={ROUTES.checkout} className="cart-pay-bar__btn">
                    Checkout →
                  </Link>
                </div>

                {/* Trust badges */}
                <div className="cart-trust">
                  <div className="cart-trust__item">
                    <ShieldIcon /><span>Secure payment</span>
                  </div>
                  <div className="cart-trust__item">
                    <RefreshIcon /><span>Free returns in 15 days</span>
                  </div>
                  <div className="cart-trust__item">
                    <LeafIcon /><span>100% authentic crafts</span>
                  </div>
                </div>
              </aside>

            </div>
          )}
        </Container>
      </div>
    </>
  );
}
