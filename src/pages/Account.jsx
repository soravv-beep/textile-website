/**
 * Account Page — WovenHaat (Dev 3 / Manav Chotai)
 * - Wishlist tab shows real items from WishlistContext (shared with /wishlist page)
 * - Addresses tab reads/writes from AddressContext (shared with Checkout)
 * - Add Address modal is fully functional
 * - Drawer on all screen sizes
 */
import { useState, useEffect, useRef, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import { useOrders } from "../context/OrdersContext.jsx";
import { useWishlist } from "../context/WishlistContext.jsx";
import { useShop } from "../context/shopContext.js";
import { useCart } from "../context/CartContext.jsx";
import { useAddress } from "../context/AddressContext.jsx";
import { ROUTES } from "../constants/routes.js";
import { Container } from "../components/ui/index.js";
import PageMeta from "../components/PageMeta.jsx";

const fmt = (n) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

const STATUS_LABEL = {
  pending: "Pending", confirmed: "Confirmed", processing: "Processing",
  shipped: "Shipped", delivered: "Delivered", cancelled: "Cancelled",
};
const STATUS_COLOR = {
  pending: "#9e4038", confirmed: "#5f2219", processing: "#3e2d22",
  shipped: "#460707", delivered: "#35603f", cancelled: "#a03018",
};

const INDIAN_STATES = [
  "Andhra Pradesh","Arunachal Pradesh","Assam","Bihar","Chhattisgarh","Goa","Gujarat","Haryana",
  "Himachal Pradesh","Jharkhand","Karnataka","Kerala","Madhya Pradesh","Maharashtra","Manipur",
  "Meghalaya","Mizoram","Nagaland","Odisha","Punjab","Rajasthan","Sikkim","Tamil Nadu","Telangana",
  "Tripura","Uttar Pradesh","Uttarakhand","West Bengal","Delhi","Jammu & Kashmir","Ladakh",
  "Puducherry","Chandigarh","Dadra & Nagar Haveli",
];

/* ── SVG icon set ── */
const Icons = {
  Profile: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="7" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/>
    </svg>
  ),
  Orders: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="3" width="20" height="18" rx="2"/><path d="M8 3v4M16 3v4M2 11h20"/>
    </svg>
  ),
  Wishlist: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  ),
  Addresses: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z"/><circle cx="12" cy="9" r="2.5"/>
    </svg>
  ),
  Payment: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>
    </svg>
  ),
  Logout: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
    </svg>
  ),
  Admin: () => (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/>
      <rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>
    </svg>
  ),
  Edit: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  ),
  Trash: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
    </svg>
  ),
  Plus: () => (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  ),
  Cart: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 0 1-8 0"/>
    </svg>
  ),
  Heart: () => (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/>
    </svg>
  ),
  Menu: () => (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/>
    </svg>
  ),
  Close: () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  ),
  Star: () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" stroke="none">
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
    </svg>
  ),
};

const TABS = [
  { id: "profile",   label: "Profile",         Icon: Icons.Profile },
  { id: "orders",    label: "Orders",          Icon: Icons.Orders },
  { id: "wishlist",  label: "Wishlist",        Icon: Icons.Wishlist },
  { id: "addresses", label: "Addresses",       Icon: Icons.Addresses },
  { id: "payment",   label: "Payment Methods", Icon: Icons.Payment },
];

/* ────────────────────────────────────────────
   Address Form Modal (Add / Edit)
──────────────────────────────────────────── */
const EMPTY_ADDR = { label: "Home", fullName: "", phone: "", address1: "", address2: "", city: "", state: "", pincode: "", isDefault: false };
const ADDR_ERROR_ID = {
  fullName: "addr-name", phone: "addr-phone", address1: "addr-line1",
  city: "addr-city", state: "addr-state", pincode: "addr-pin",
};

function AddressModal({ initial, onSave, onClose, returnFocusTo }) {
  const [f, setF] = useState(initial || EMPTY_ADDR);
  const [errors, setErrors] = useState({});
  const modalRef = useRef(null);
  const openerRef = useRef(null);

  const set = (k) => (e) => {
    const val = e.target.type === "checkbox" ? e.target.checked : e.target.value;
    setF((x) => ({ ...x, [k]: val }));
    setErrors((x) => ({ ...x, [k]: "" }));
  };

  const validate = () => {
    const e = {};
    if (!f.fullName.trim()) e.fullName = "Full name is required.";
    if (!f.phone.trim() || !/^\d{10}$/.test(f.phone.replace(/\s/g, ""))) e.phone = "Enter a valid 10-digit number.";
    if (!f.address1.trim()) e.address1 = "Address is required.";
    if (!f.city.trim()) e.city = "City is required.";
    if (!f.state) e.state = "State is required.";
    if (!f.pincode.trim() || !/^\d{6}$/.test(f.pincode)) e.pincode = "Enter a valid 6-digit PIN.";
    return e;
  };

  const handleSubmit = (ev) => {
    ev.preventDefault();
    const e = validate();
    if (Object.keys(e).length) {
      setErrors(e);
      const firstId = ADDR_ERROR_ID[Object.keys(e)[0]];
      requestAnimationFrame(() => {
        const el = firstId && document.getElementById(firstId);
        if (!el) return;
        el.focus({ preventScroll: true });
        el.scrollIntoView({ block: "center" });
      });
      return;
    }
    onSave(f);
  };

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  // Accessibility: focus the first field, trap Tab, Esc closes, restore focus to the opener.
  useEffect(() => {
    const el = modalRef.current;
    openerRef.current = document.activeElement;
    const focusables = () => (el
      ? [...el.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])')]
          .filter((n) => n.getClientRects().length > 0)
      : []);
    const nameInput = el && el.querySelector("#addr-name");
    if (nameInput) nameInput.focus();
    else focusables()[0]?.focus();

    const onKey = (ev) => {
      if (ev.key === "Escape") { ev.preventDefault(); onClose(); return; }
      if (ev.key !== "Tab") return;
      const list = focusables();
      if (!list.length) return;
      const firstEl = list[0];
      const lastEl = list[list.length - 1];
      if (ev.shiftKey && document.activeElement === firstEl) { ev.preventDefault(); lastEl.focus(); }
      else if (!ev.shiftKey && document.activeElement === lastEl) { ev.preventDefault(); firstEl.focus(); }
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      document.removeEventListener("keydown", onKey, true);
      const opener = (returnFocusTo && returnFocusTo.current) || openerRef.current;
      if (opener && typeof opener.focus === "function") opener.focus();
    };
  }, [onClose, returnFocusTo]);

  // Keep the bottom sheet inside the visual viewport when the phone keyboard opens.
  useEffect(() => {
    const vv = window.visualViewport;
    const el = modalRef.current;
    if (!vv || !el) return undefined;
    const update = () => el.style.setProperty("--sheet-vh", `${Math.round(vv.height)}px`);
    update();
    vv.addEventListener("resize", update);
    return () => vv.removeEventListener("resize", update);
  }, []);

  return (
    <div className="ac-modal-overlay" onClick={onClose}>
      <div className="ac-modal" ref={modalRef} role="dialog" aria-modal="true" aria-labelledby="addr-modal-title" tabIndex={-1} onClick={(e) => e.stopPropagation()}>
        <div className="ac-sheet-handle" aria-hidden="true" />
        <div className="ac-modal__header">
          <h3 className="ac-modal__title" id="addr-modal-title">{initial?.id ? "Edit Address" : "Add New Address"}</h3>
          <button type="button" className="ac-drawer__close" onClick={onClose} aria-label="Close"><Icons.Close /></button>
        </div>
        <form className="ac-modal__form" onSubmit={handleSubmit} noValidate>
          {/* Label */}
          <div className="ac-field">
            <label className="ac-field__label">Label</label>
            <div className="ac-addr-label-row">
              {["Home", "Work", "Other"].map((lbl) => (
                <button key={lbl} type="button"
                  className={`ac-addr-label-chip${f.label === lbl ? " is-active" : ""}`}
                  aria-pressed={f.label === lbl}
                  onClick={() => setF((x) => ({ ...x, label: lbl }))}
                >{lbl}</button>
              ))}
            </div>
          </div>

          <div className="ac-modal__row">
            <div className="ac-field">
              <label className="ac-field__label" htmlFor="addr-name">Full Name *</label>
              <input className={`ac-field__input${errors.fullName ? " ac-field__input--err" : ""}`}
                value={f.fullName} onChange={set("fullName")} placeholder="e.g. Manav Chotai" id="addr-name"
                autoComplete="name" aria-required="true"
                aria-invalid={errors.fullName ? "true" : undefined}
                aria-describedby={errors.fullName ? "addr-name-err" : undefined} />
              {errors.fullName && <p className="ac-field__err" id="addr-name-err">{errors.fullName}</p>}
            </div>
            <div className="ac-field">
              <label className="ac-field__label" htmlFor="addr-phone">Mobile *</label>
              <input className={`ac-field__input${errors.phone ? " ac-field__input--err" : ""}`}
                value={f.phone} onChange={set("phone")} placeholder="10-digit mobile" type="tel" inputMode="numeric" autoComplete="tel" id="addr-phone"
                aria-required="true"
                aria-invalid={errors.phone ? "true" : undefined}
                aria-describedby={errors.phone ? "addr-phone-err" : undefined} />
              {errors.phone && <p className="ac-field__err" id="addr-phone-err">{errors.phone}</p>}
            </div>
          </div>

          <div className="ac-field">
            <label className="ac-field__label" htmlFor="addr-line1">Address Line 1 *</label>
            <input className={`ac-field__input${errors.address1 ? " ac-field__input--err" : ""}`}
              value={f.address1} onChange={set("address1")} placeholder="House / flat / street" id="addr-line1" autoComplete="address-line1"
              aria-required="true"
              aria-invalid={errors.address1 ? "true" : undefined}
              aria-describedby={errors.address1 ? "addr-line1-err" : undefined} />
            {errors.address1 && <p className="ac-field__err" id="addr-line1-err">{errors.address1}</p>}
          </div>
          <div className="ac-field">
            <label className="ac-field__label" htmlFor="addr-line2">Address Line 2 <span style={{fontWeight:400,color:"var(--color-muted)"}}>(optional)</span></label>
            <input className="ac-field__input" value={f.address2} onChange={set("address2")}
              placeholder="Landmark, apartment no." id="addr-line2" autoComplete="address-line2" />
          </div>

          <div className="ac-modal__row ac-modal__row--3">
            <div className="ac-field">
              <label className="ac-field__label" htmlFor="addr-city">City *</label>
              <input className={`ac-field__input${errors.city ? " ac-field__input--err" : ""}`}
                value={f.city} onChange={set("city")} placeholder="e.g. Panipat" id="addr-city" autoComplete="address-level2"
                aria-required="true"
                aria-invalid={errors.city ? "true" : undefined}
                aria-describedby={errors.city ? "addr-city-err" : undefined} />
              {errors.city && <p className="ac-field__err" id="addr-city-err">{errors.city}</p>}
            </div>
            <div className="ac-field">
              <label className="ac-field__label" htmlFor="addr-state">State *</label>
              <select className={`ac-field__input ac-field__select${errors.state ? " ac-field__input--err" : ""}`}
                value={f.state} onChange={set("state")} id="addr-state" autoComplete="address-level1"
                aria-required="true"
                aria-invalid={errors.state ? "true" : undefined}
                aria-describedby={errors.state ? "addr-state-err" : undefined}>
                <option value="">Select state</option>
                {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              {errors.state && <p className="ac-field__err" id="addr-state-err">{errors.state}</p>}
            </div>
            <div className="ac-field">
              <label className="ac-field__label" htmlFor="addr-pin">PIN Code *</label>
              <input className={`ac-field__input${errors.pincode ? " ac-field__input--err" : ""}`}
                value={f.pincode} onChange={set("pincode")} placeholder="6-digit PIN" inputMode="numeric" maxLength={6} id="addr-pin" autoComplete="postal-code"
                aria-required="true"
                aria-invalid={errors.pincode ? "true" : undefined}
                aria-describedby={errors.pincode ? "addr-pin-err" : undefined} />
              {errors.pincode && <p className="ac-field__err" id="addr-pin-err">{errors.pincode}</p>}
            </div>
          </div>

          <label className="ac-addr-default-check">
            <input type="checkbox" checked={f.isDefault} onChange={set("isDefault")} id="addr-default" />
            Set as default address
          </label>

          <div className="ac-modal__actions">
            <button type="button" className="ac-cancel-btn" onClick={onClose}>Cancel</button>
            <button type="submit" className="ac-save-btn" id="addr-save-btn">
              {initial?.id ? "Save Changes" : "Add Address"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────
   Profile Tab
──────────────────────────────────────────── */
/* ── Age calculator ── */
function calcAge(dob) {
  if (!dob) return null;
  const birth = new Date(dob);
  if (isNaN(birth)) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
  return age < 0 ? null : age;
}

/* ── Info-card icons ── */
const IC = {
  User: () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="7" r="4"/><path d="M5 21v-2a7 7 0 0 1 14 0v2"/></svg>,
  Calendar: () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>,
  Clock: () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>,
  Phone: () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.61 3.37 2 2 0 0 1 3.6 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.6a16 16 0 0 0 6 6l.96-.96a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>,
  Mail: () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>,
  Gender: () => <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="9" r="5"/><path d="M12 14v7M9 18h6"/></svg>,
  Star: () => <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" stroke="none"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>,
  MailSm: () => <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>,
};

function ProfileTab({ user, updateProfile, onJump, counts }) {
  const [edit, setEdit] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState({});
  const [saved, setSaved] = useState(false);
  const [kbdOpen, setKbdOpen] = useState(false);

  const [f, setF] = useState({
    firstName: user?.firstName || (user?.name?.split(" ")[0] || ""),
    lastName:  user?.lastName  || (user?.name?.split(" ").slice(1).join(" ") || ""),
    phone:     user?.phone     || "",
    dob:       user?.dob       || "",
    gender:    user?.gender    || "",
  });
  const set = (k) => (e) => {
    const v = e.target.value;
    setF((x) => ({ ...x, [k]: v }));
    setErrors((x) => {
      if (!x[k]) return x;
      const next = { ...x };
      delete next[k];
      return next;
    });
  };

  /* Hide the fixed action bar while the on-screen keyboard is open (phones). */
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return undefined;
    const onResize = () => setKbdOpen(window.innerHeight - vv.height > 150);
    vv.addEventListener("resize", onResize);
    return () => vv.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!saved) return undefined;
    const t = window.setTimeout(() => setSaved(false), 3500);
    return () => window.clearTimeout(t);
  }, [saved]);

  useEffect(() => {
    if (!edit) {
      setF({
        firstName: user?.firstName || (user?.name?.split(" ")[0] || ""),
        lastName:  user?.lastName  || (user?.name?.split(" ").slice(1).join(" ") || ""),
        phone:     user?.phone     || "",
        dob:       user?.dob       || "",
        gender:    user?.gender    || "",
      });
    }
  }, [user, edit]);

  const displayName = [
    user?.firstName || user?.name?.split(" ")[0] || "",
    user?.lastName  || user?.name?.split(" ").slice(1).join(" ") || "",
  ].filter(Boolean).join(" ") || user?.name || "—";

  const avatarInitials = displayName
    .split(" ").slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || "").join("") || "U";

  const memberSince = user?.createdAt
    ? new Date(user.createdAt).getFullYear() : null;

  const validate = () => {
    const e = {};
    if (!f.firstName.trim()) e.firstName = "First name is required.";
    if (f.phone.trim() && !/^\d{10}$/.test(f.phone.trim())) e.phone = "Enter a 10-digit mobile number.";
    if (f.dob && new Date(f.dob) > new Date()) e.dob = "Date of birth cannot be in the future.";
    return e;
  };

  const handleSave = async () => {
    const next = validate();
    setErrors(next);
    const firstErr = ["firstName", "phone", "dob"].find((k) => next[k]);
    if (firstErr) {
      const ids = { firstName: "pf-fname", phone: "pf-phone", dob: "pf-dob" };
      requestAnimationFrame(() => {
        const el = document.getElementById(ids[firstErr]);
        el?.scrollIntoView({ block: "center", behavior: "smooth" });
        el?.focus({ preventScroll: true });
      });
      return;
    }
    setLoading(true);
    const fullName = [f.firstName.trim(), f.lastName.trim()].filter(Boolean).join(" ");
    await updateProfile({
      name:      fullName || user?.name,
      firstName: f.firstName.trim(),
      lastName:  f.lastName.trim(),
      phone:     f.phone.trim(),
      dob:       f.dob,
      gender:    f.gender,
    });
    setEdit(false);
    setLoading(false);
    setSaved(true);
  };

  const handleCancel = () => {
    setErrors({});
    setF({
      firstName: user?.firstName || (user?.name?.split(" ")[0] || ""),
      lastName:  user?.lastName  || (user?.name?.split(" ").slice(1).join(" ") || ""),
      phone:     user?.phone     || "",
      dob:       user?.dob       || "",
      gender:    user?.gender    || "",
    });
    setEdit(false);
  };

  /* ── View mode: formatted DOB ── */
  const dobDisplay = user?.dob
    ? new Date(user.dob).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })
    : "—";
  const ageDisplay = calcAge(user?.dob);

  return (
    <div className={`pf-root${edit ? " pf-root--editing" : ""}`}>

      {/* ══════════════════════════════════════════
          BANNER
      ══════════════════════════════════════════ */}
      <div className="pf-banner">
        {/* Textile pattern overlay */}
        <svg className="pf-banner__pattern" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <pattern id="pf-textile" x="0" y="0" width="40" height="40" patternUnits="userSpaceOnUse">
              <path d="M0 20 Q10 0 20 20 Q30 40 40 20" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1"/>
              <path d="M0 0 Q10 20 20 0 Q30-20 40 0" fill="none" stroke="rgba(255,255,255,0.04)" strokeWidth="0.8"/>
              <circle cx="20" cy="20" r="1.5" fill="rgba(196,160,100,0.18)"/>
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#pf-textile)"/>
        </svg>

        {/* Decorative right leaf */}
        <svg className="pf-banner__leaf-right" aria-hidden="true" viewBox="0 0 120 180" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M60 170 C60 170 10 120 10 70 C10 30 35 5 60 5 C85 5 110 30 110 70 C110 120 60 170 60 170Z" fill="rgba(196,160,100,0.18)"/>
          <path d="M60 170 L60 5" stroke="rgba(196,160,100,0.3)" strokeWidth="1.5"/>
          <path d="M60 40 C40 50 20 60 10 70" stroke="rgba(196,160,100,0.25)" strokeWidth="1"/>
          <path d="M60 60 C40 65 25 72 15 82" stroke="rgba(196,160,100,0.2)" strokeWidth="1"/>
          <path d="M60 80 C42 83 30 90 22 100" stroke="rgba(196,160,100,0.18)" strokeWidth="1"/>
          <path d="M60 40 C80 50 100 60 110 70" stroke="rgba(196,160,100,0.25)" strokeWidth="1"/>
          <path d="M60 60 C78 65 93 72 103 82" stroke="rgba(196,160,100,0.2)" strokeWidth="1"/>
          <path d="M60 80 C76 83 88 90 96 100" stroke="rgba(196,160,100,0.18)" strokeWidth="1"/>
        </svg>

        {/* Avatar */}
        <div className="pf-avatar-ring">
          {user?.avatar
            ? <img src={user.avatar} alt={displayName} className="pf-avatar-img" />
            : <div className="pf-avatar-initials">{avatarInitials}</div>
          }
        </div>

        {/* Identity block */}
        <div className="pf-banner__identity">
          <h2 className="pf-banner__name">{displayName}</h2>
          <p className="pf-banner__email">
            <IC.MailSm />
            {user?.email || "—"}
          </p>
          {memberSince && (
            <span className="pf-member-badge">
              <IC.Star /> Member Since {memberSince}
            </span>
          )}
        </div>

        {/* Edit button */}
        {!edit && (
          <button className="pf-edit-btn" onClick={() => setEdit(true)} id="account-edit-btn">
            <Icons.Edit /> Edit Profile
          </button>
        )}
      </div>

      {/* ══════════════════════════════════════════
          CONTENT AREA
      ══════════════════════════════════════════ */}
      <div className="pf-content">

        {/* Decorative watermark leaf */}
        <svg className="pf-content__watermark" aria-hidden="true" viewBox="0 0 200 300" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path d="M100 290 C100 290 15 200 15 110 C15 50 55 8 100 8 C145 8 185 50 185 110 C185 200 100 290 100 290Z" fill="rgba(95,34,25,0.04)"/>
          <path d="M100 290 L100 8" stroke="rgba(95,34,25,0.07)" strokeWidth="2"/>
          <path d="M100 60 C65 75 35 95 15 110" stroke="rgba(95,34,25,0.05)" strokeWidth="1.5"/>
          <path d="M100 100 C68 108 42 122 25 140" stroke="rgba(95,34,25,0.05)" strokeWidth="1.5"/>
          <path d="M100 140 C72 146 50 158 36 173" stroke="rgba(95,34,25,0.04)" strokeWidth="1.5"/>
          <path d="M100 60 C135 75 165 95 185 110" stroke="rgba(95,34,25,0.05)" strokeWidth="1.5"/>
          <path d="M100 100 C132 108 158 122 175 140" stroke="rgba(95,34,25,0.05)" strokeWidth="1.5"/>
          <path d="M100 140 C128 146 150 158 164 173" stroke="rgba(95,34,25,0.04)" strokeWidth="1.5"/>
        </svg>

        {saved && (
          <p className="pf-saved" role="status" aria-live="polite">Profile updated.</p>
        )}

        {/* Phone-only shortcut chips: jump straight to Orders / Wishlist / Addresses. */}
        {!edit && onJump && (
          <div className="pf-chips" role="group" aria-label="Account shortcuts">
            <button type="button" className="pf-chip" onClick={() => onJump("orders")} id="chip-orders">
              <strong>{counts.orders}</strong><span>Orders</span>
            </button>
            <button type="button" className="pf-chip" onClick={() => onJump("wishlist")} id="chip-wishlist">
              <strong>{counts.wishlist}</strong><span>Wishlist</span>
            </button>
            <button type="button" className="pf-chip" onClick={() => onJump("addresses")} id="chip-addresses">
              <strong>{counts.addresses}</strong><span>Addresses</span>
            </button>
          </div>
        )}

        {!edit ? (
          <>
            {/* ── Personal Information ── */}
            <div className="pf-section">
              <h3 className="pf-section__heading">
                <span className="pf-section__bar" />
                Personal Information
              </h3>
              <div className="pf-grid">

                <div className="pf-card">
                  <span className="pf-card__icon"><IC.User /></span>
                  <div className="pf-card__body">
                    <span className="pf-card__label">First Name</span>
                    <span className="pf-card__value">
                      {user?.firstName || user?.name?.split(" ")[0] || "—"}
                    </span>
                  </div>
                </div>

                <div className="pf-card">
                  <span className="pf-card__icon"><IC.User /></span>
                  <div className="pf-card__body">
                    <span className="pf-card__label">Last Name</span>
                    <span className="pf-card__value">
                      {user?.lastName || user?.name?.split(" ").slice(1).join(" ") || "—"}
                    </span>
                  </div>
                </div>

                <div className="pf-card">
                  <span className="pf-card__icon"><IC.Gender /></span>
                  <div className="pf-card__body">
                    <span className="pf-card__label">Gender</span>
                    <span className="pf-card__value" style={{ textTransform: "capitalize" }}>
                      {user?.gender || "—"}
                    </span>
                  </div>
                </div>

                <div className="pf-card">
                  <span className="pf-card__icon"><IC.Calendar /></span>
                  <div className="pf-card__body">
                    <span className="pf-card__label">Date of Birth</span>
                    <span className="pf-card__value">{dobDisplay}</span>
                  </div>
                </div>

                <div className="pf-card">
                  <span className="pf-card__icon"><IC.Clock /></span>
                  <div className="pf-card__body">
                    <span className="pf-card__label">Age</span>
                    <span className="pf-card__value">
                      {ageDisplay !== null ? `${ageDisplay} years` : "—"}
                    </span>
                  </div>
                </div>

              </div>
            </div>

            {/* ── Contact Details ── */}
            <div className="pf-section">
              <h3 className="pf-section__heading">
                <span className="pf-section__bar" />
                Contact Details
              </h3>
              <div className="pf-grid">

                <div className="pf-card">
                  <span className="pf-card__icon"><IC.Phone /></span>
                  <div className="pf-card__body">
                    <span className="pf-card__label">Mobile</span>
                    <span className="pf-card__value">{user?.phone || "—"}</span>
                  </div>
                </div>

                <div className="pf-card">
                  <span className="pf-card__icon"><IC.Mail /></span>
                  <div className="pf-card__body">
                    <span className="pf-card__label">Email Address</span>
                    <span className="pf-card__value">{user?.email || "—"}</span>
                  </div>
                </div>

              </div>
            </div>
          </>
        ) : (

          /* ── Edit mode ── */
          <div className="pf-edit-form">

            <div className="pf-edit-header">
              <div className="pf-edit-header__icon"><Icons.Edit /></div>
              <div>
                <p className="pf-edit-header__title">Edit Your Profile</p>
                <p className="pf-edit-header__sub">Changes are saved to your account instantly.</p>
              </div>
            </div>

            {/* Personal */}
            <div className="pf-section">
              <h3 className="pf-section__heading">
                <span className="pf-section__bar" />
                Personal Details
              </h3>
              <div className="pf-form-grid">
                <div className="ac-field">
                  <label className="ac-field__label" htmlFor="pf-fname">First Name</label>
                  <input className={`ac-field__input${errors.firstName ? " ac-field__input--err" : ""}`} id="pf-fname" value={f.firstName}
                    onChange={set("firstName")} placeholder="First name" autoComplete="given-name"
                    aria-invalid={errors.firstName ? "true" : undefined}
                    aria-describedby={errors.firstName ? "pf-fname-err" : undefined} />
                  {errors.firstName && <p className="ac-field__err" id="pf-fname-err">{errors.firstName}</p>}
                </div>
                <div className="ac-field">
                  <label className="ac-field__label" htmlFor="pf-lname">Last Name</label>
                  <input className="ac-field__input" id="pf-lname" value={f.lastName}
                    onChange={set("lastName")} placeholder="Last name" autoComplete="family-name" />
                </div>
                <div className="ac-field">
                  <label className="ac-field__label" htmlFor="pf-dob">Date of Birth</label>
                  <input className={`ac-field__input${errors.dob ? " ac-field__input--err" : ""}`} id="pf-dob" type="date" value={f.dob}
                    onChange={set("dob")} max={new Date().toISOString().split("T")[0]}
                    aria-invalid={errors.dob ? "true" : undefined}
                    aria-describedby={errors.dob ? "pf-dob-err" : undefined} />
                  {errors.dob && <p className="ac-field__err" id="pf-dob-err">{errors.dob}</p>}
                </div>
                <div className="ac-field">
                  <label className="ac-field__label">Age</label>
                  <div className="ac-age-display">
                    {calcAge(f.dob) !== null
                      ? <><span className="ac-age-display__num">{calcAge(f.dob)}</span><span className="ac-age-display__unit">years</span></>
                      : <span className="ac-age-display__placeholder">Calculated from DOB</span>
                    }
                  </div>
                </div>
                <div className="ac-field ac-field--full">
                  <label className="ac-field__label" htmlFor="pf-gender">Gender</label>
                  <div className="ac-gender-chips" id="pf-gender">
                    {["male", "female", "non-binary", "prefer not to say"].map((g) => (
                      <button key={g} type="button"
                        className={`ac-gender-chip${f.gender === g ? " is-active" : ""}`}
                        onClick={() => setF((x) => ({ ...x, gender: g }))}
                        aria-pressed={f.gender === g}
                        id={`gender-${g.replace(/\s/g, "-")}`}>
                        {g.charAt(0).toUpperCase() + g.slice(1)}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Contact */}
            <div className="pf-section">
              <h3 className="pf-section__heading">
                <span className="pf-section__bar" />
                Contact Details
              </h3>
              <div className="pf-form-grid">
                <div className="ac-field">
                                    <label className="ac-field__label" htmlFor="pf-phone">Mobile Number</label>
                  <input className={`ac-field__input${errors.phone ? " ac-field__input--err" : ""}`} id="pf-phone" type="tel" value={f.phone}
                    onChange={set("phone")} placeholder="10-digit mobile" inputMode="tel" autoComplete="tel"
                    aria-invalid={errors.phone ? "true" : undefined}
                    aria-describedby={errors.phone ? "pf-phone-err" : undefined} />
                  {errors.phone && <p className="ac-field__err" id="pf-phone-err">{errors.phone}</p>}
                </div>
                <div className="ac-field">
                  <label className="ac-field__label" htmlFor="pf-email">
                    Email Address{" "}
                    <span className="ac-field__label-note" id="pf-email-note">(cannot be changed)</span>
                  </label>
                  <input className="ac-field__input ac-field__input--readonly" id="pf-email" value={user?.email || ""} readOnly
                    aria-describedby="pf-email-note" />
                </div>
              </div>
            </div>

            <div className={`ac-edit-actions${kbdOpen ? " ac-edit-actions--kbd" : ""}`}>
              <button type="button" className="ac-save-btn" onClick={handleSave} disabled={loading} id="profile-save-btn">
                {loading
                  ? <><span className="ac-save-btn__spinner" aria-hidden="true" />Saving…</>
                  : <><Icons.Edit />Save Changes</>}
              </button>
              <button type="button" className="ac-cancel-btn" onClick={handleCancel}>Cancel</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}


/* ────────────────────────────────────────────
   Orders Tab
──────────────────────────────────────────── */
function OrdersTab({ orders }) {
  if (!orders || orders.length === 0) {
    return (
      <div className="ac-panel">
        <h2 className="ac-panel__title">My Orders</h2>
        <div className="ac-empty">
          <p className="ac-empty__text">You have not placed any orders yet.</p>
          <p className="ac-empty__hint">When you place an order, it shows up here with tracking and details.</p>
          <Link to={ROUTES.shop} className="ac-empty__cta">Start Shopping</Link>
          <Link to={ROUTES.wishlist} className="ac-empty__wish">View your wishlist</Link>
        </div>
      </div>
    );
  }
  return (
    <div className="ac-panel">
      <h2 className="ac-panel__title">My Orders</h2>
      <div className="ac-orders-list">
        {orders.map((o) => {
          const items = o.items || [];
          const thumbs = items.filter((it) => it.image).slice(0, 3);
          const extra = items.length - thumbs.length;
          return (
          <div key={o.id} className="ac-order-card">
            <div className="ac-order-card__top">
              <span className="ac-order-card__id">Order #{o.id}</span>
              <span className="ac-order-badge" style={{ color: STATUS_COLOR[o.status], background: STATUS_COLOR[o.status] + "18" }}>
                <span className="ac-order-badge__dot" aria-hidden="true" />
                {STATUS_LABEL[o.status] || o.status}
              </span>
            </div>
            <p className="ac-order-card__meta">
              <span className="ac-order-card__summary">
                {new Date(o.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}
                {" · "}{items.length} item{items.length !== 1 ? "s" : ""}
              </span>
              {" · "}<span className="ac-order-card__total">{fmt(o.total)}</span>
            </p>
            {thumbs.length > 0 && (
              <div className="ac-order-card__thumbs" aria-hidden="true">
                {thumbs.map((it, i) => (
                  <img key={i} className="ac-order-card__thumb" src={it.image} alt="" width="44" height="44" loading="lazy" />
                ))}
                {extra > 0 && <span className="ac-order-card__more">+{extra}</span>}
              </div>
            )}
            <Link to={ROUTES.orders} className="ac-order-card__link">View Details</Link>
          </div>
          );
        })}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────
   Wishlist Tab — connected to WishlistContext
──────────────────────────────────────────── */
function WishlistTab() {
  const { items, remove } = useWishlist();
  const { addItem: addToCart } = useCart();
  const { notify } = useShop();
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();

  const handleMoveToCart = (item) => {
    if (!isAuthenticated) { navigate(ROUTES.login); return; }
    addToCart(item, 1);
    remove(item.slug);
    notify(`${item.name} moved to cart.`);
  };

  const handleRemove = (item) => {
    remove(item.slug);
    notify(`Removed ${item.name} from wishlist.`);
  };

  if (items.length === 0) {
    return (
      <div className="ac-panel">
        <h2 className="ac-panel__title">My Wishlist</h2>
        <div className="ac-empty">
          <div className="ac-empty__icon" style={{ color: "var(--color-border)", marginBottom: "var(--sp-3)" }}>
            <Icons.Wishlist />
          </div>
          <p className="ac-empty__text">Your wishlist is empty. Save items you love!</p>
          <Link to={ROUTES.shop} className="ac-empty__cta">
            <span className="ac-empty__cta-desktop">Explore the Shop</span>
            <span className="ac-empty__cta-phone">Browse the shop</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="ac-panel">
      <div className="ac-panel__title-row">
        <h2 className="ac-panel__title" style={{ marginBottom: 0, borderBottom: "none", paddingBottom: 0 }}>
          My Wishlist
        </h2>
        <span className="ac-wl-count">{items.length} item{items.length !== 1 ? "s" : ""}</span>
      </div>
      <div className="ac-wl-grid">
        {items.map((item) => (
          <div key={item.slug} className={`ac-wl-card${item.stock === 0 ? " ac-wl-card--oos" : ""}`}>
            <Link to={`/product/${item.slug}`} className="ac-wl-card__img-wrap">
              {item.image
                ? <img src={item.image} alt={item.name} loading="lazy" className="ac-wl-card__img" />
                : <div className="ac-wl-card__img-ph">–</div>
              }
              {item.stock === 0 && <div className="ac-wl-card__oos">Out of Stock</div>}
            </Link>
            <div className="ac-wl-card__body">
              <Link to={`/product/${item.slug}`} className="ac-wl-card__name">{item.name}</Link>
              {item.variant && <p className="ac-wl-card__variant">{item.variant}</p>}
              <div className="ac-wl-card__footer">
                <span className="ac-wl-card__price">{fmt(item.price)}</span>
                {item.stock > 0 && item.stock <= 5 && (
                  <span className="ac-wl-card__low-stock">Only {item.stock} left</span>
                )}
              </div>
              <div className="ac-wl-card__actions">
                <button
                  className="ac-wl-card__cart-btn"
                  onClick={() => handleMoveToCart(item)}
                  disabled={item.stock === 0}
                  id={`wl-cart-${item.slug}`}
                >
                  <Icons.Cart /> {item.stock === 0 ? "Out of Stock" : "Move to Cart"}
                </button>
                <button
                  className="ac-wl-card__remove-btn"
                  onClick={() => handleRemove(item)}
                  aria-label={`Remove ${item.name} from wishlist`}
                >
                  <Icons.Trash />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────
   Addresses Tab — connected to AddressContext
──────────────────────────────────────────── */
function AddressesTab() {
  const { addresses, addAddress, updateAddress, removeAddress, setDefault } = useAddress();
  const [modal, setModal] = useState(null); // null | "add" | address-object (for edit)
  const closeModal = useCallback(() => setModal(null), []);
  const openerRef = useRef(null);
  const openAdd = (e) => { openerRef.current = e.currentTarget; setModal("add"); };
  const openEdit = (a) => (e) => { openerRef.current = e.currentTarget; setModal(a); };

  const handleSave = async (formData) => {
    if (modal?.id) {
      await updateAddress(modal.id, formData);
    } else {
      await addAddress(formData);
    }
    setModal(null);
  };

  return (
    <div className="ac-panel">
      <div className="ac-panel__title-row">
        <h2 className="ac-panel__title" style={{ marginBottom: 0, borderBottom: "none", paddingBottom: 0 }}>
          Saved Addresses
        </h2>
        <button className="ac-add-addr-btn" onClick={openAdd} id="add-address-btn">
          <Icons.Plus /> Add Address
        </button>
      </div>

      {addresses.length === 0 ? (
        <div className="ac-empty" style={{ paddingTop: "var(--sp-6)" }}>
          <p className="ac-empty__text">No saved addresses yet.</p>
          <button type="button" className="ac-empty__cta ac-addr-empty__cta" onClick={openAdd}>
            <span className="ac-empty__cta-phone">Add your first address</span>
          </button>
        </div>
      ) : (
        <div className="ac-addr-list">
          {addresses.map((a) => (
            <div key={a.id} className={`ac-addr-card${a.isDefault ? " ac-addr-card--default" : ""}`}>
              <div className="ac-addr-card__top">
                <div className="ac-addr-card__label-row">
                  <span className="ac-addr-card__label">{a.label}</span>
                  {a.isDefault && <span className="ac-addr-card__default-badge">Default</span>}
                </div>
                <div className="ac-addr-card__actions">
                  <button className="ac-addr-card__edit" onClick={openEdit(a)} title="Edit" aria-label={`Edit ${a.label} address`}>
                    <Icons.Edit />
                  </button>
                  <button className="ac-addr-card__del" onClick={() => removeAddress(a.id)} title="Delete" aria-label={`Delete ${a.label} address`}>
                    <Icons.Trash />
                  </button>
                </div>
              </div>
              <p className="ac-addr-card__name">{a.fullName} · <a className="ac-addr-card__tel" href={`tel:${a.phone}`}>{a.phone}</a></p>
              <p className="ac-addr-card__line">
                {a.address1}{a.address2 ? `, ${a.address2}` : ""}, {a.city}, {a.state} – {a.pincode}
              </p>
              {!a.isDefault && (
                <button className="ac-addr-card__set-default" onClick={() => setDefault(a.id)}>
                  Set as Default
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit modal */}
      {modal && (
        <AddressModal
          initial={modal === "add" ? null : modal}
          onSave={handleSave}
          onClose={closeModal}
          returnFocusTo={openerRef}
        />
      )}
    </div>
  );
}

/* ────────────────────────────────────────────
   Payment Methods Tab
──────────────────────────────────────────── */
function PaymentTab({ user }) {
  // Masked card display: holder initials only, never the full name or number.
  const initials = (user?.name || [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "")
    .trim().split(/\s+/).filter(Boolean).slice(0, 2)
    .map((w) => w[0].toUpperCase()).join("") || "—";
  return (
    <div className="ac-panel">
      <h2 className="ac-panel__title">Payment Methods</h2>
      <div className="ac-pay-list">
        <div className="ac-pay-card">
          <span className="ac-pay-card__icon"><Icons.Payment /></span>
          <div className="ac-pay-card__body">
            <p className="ac-pay-card__name">VISA ending in 4242</p>
            <p className="ac-pay-card__exp">Expires 12/26</p>
          </div>
          <span className="ac-pay-card__default">Default</span>
          <p className="ac-pay-card__number" aria-label="Card ending in 4242">•••• •••• •••• 4242</p>
          <span className="ac-pay-card__holder" aria-label={`Card holder initials ${initials.split("").join(" ")}`}>{initials}</span>
        </div>
        <p className="ac-pay-reassure">Card details are shown masked: last 4 digits, expiry and holder initials.</p>
        <button className="ac-addr-add" id="add-payment-btn">+ Add Payment Method</button>
      </div>
    </div>
  );
}

/* ────────────────────────────────────────────
   Main Page
──────────────────────────────────────────── */
export default function AccountPage() {
  const { user, logout, updateProfile } = useAuth();
  const { orders } = useOrders();
  const { items: wishItems } = useWishlist();
  const { addresses } = useAddress();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState("profile");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const drawerRef = useRef(null);

  /* Esc closes the drawer, Tab stays inside it, and focus returns to where it
     was when the drawer closes. */
  useEffect(() => {
    if (!drawerOpen) return undefined;
    const drawer = drawerRef.current;
    const prevFocus = document.activeElement;
    const focusables = () => Array.from(
      drawer?.querySelectorAll("button, a[href], input, [tabindex]:not([tabindex='-1'])") || []
    ).filter((el) => !el.disabled);
    focusables()[0]?.focus();
    const onKey = (e) => {
      if (e.key === "Escape") { setDrawerOpen(false); return; }
      if (e.key !== "Tab") return;
      const list = focusables();
      if (!list.length) return;
      const first = list[0];
      const last = list[list.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      if (prevFocus instanceof HTMLElement) prevFocus.focus();
    };
  }, [drawerOpen]);

  useEffect(() => {
    document.body.style.overflow = drawerOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [drawerOpen]);

  const handleLogout = () => {
    logout();
    navigate(ROUTES.login, { replace: true });
  };

  const counts = { orders: orders.length, wishlist: wishItems.length, addresses: addresses.length };

  const renderContent = () => {
    switch (activeTab) {
      case "profile":   return <ProfileTab user={user} updateProfile={updateProfile} onJump={setActiveTab} counts={counts} />;
      case "orders":    return <OrdersTab orders={orders} />;
      case "wishlist":  return <WishlistTab />;
      case "addresses": return <AddressesTab />;
      case "payment":   return <PaymentTab user={user} />;
      default:          return <ProfileTab user={user} updateProfile={updateProfile} onJump={setActiveTab} counts={counts} />;
    }
  };

  const activeLabel = TABS.find((t) => t.id === activeTab)?.label || "Profile";

  /* Derive first name for welcome line */
  const firstName = user?.firstName || user?.name?.split(" ")[0] || "there";

  /* Sidebar nav list — reused in both desktop sidebar and mobile drawer */
  const SidebarNav = ({ onItemClick }) => (
    <ul className="ac-sidebar__list">
      {TABS.map(({ id, label, Icon }) => (
        <li key={id}>
          <button
            className={`ac-nav-item${activeTab === id ? " is-active" : ""}`}
            onClick={() => { setActiveTab(id); onItemClick?.(); }}
            id={`nav-tab-${id}`}
          >
            <span className="ac-nav-item__icon"><Icon /></span>
            <span>{label}</span>
          </button>
        </li>
      ))}
      <li className="ac-sidebar__list-divider" />
      {user?.role === "admin" && (
        <li>
          <Link
            to={ROUTES.adminDashboard}
            className="ac-nav-item"
            onClick={() => onItemClick?.()}
            id="nav-admin-dashboard"
          >
            <span className="ac-nav-item__icon"><Icons.Admin /></span>
            <span>Admin Dashboard</span>
          </Link>
        </li>
      )}
      <li>
        <button className="ac-nav-item ac-nav-item--logout"
          onClick={() => { onItemClick?.(); handleLogout(); }} id="nav-logout-btn">
          <span className="ac-nav-item__icon"><Icons.Logout /></span>
          <span>Logout</span>
        </button>
      </li>
    </ul>
  );

  return (
    <>
      <PageMeta title="My Account — WovenHaat" description="Manage your profile, orders, addresses and payment methods." />
      <div className="ac-page">
        <Container>
          <h1 className="visually-hidden">My Account</h1>
          {/* Mobile-only top bar */}
          <div className="ac-topbar">
            <button className="ac-drawer-toggle" onClick={() => setDrawerOpen(true)}
              aria-label="Open account menu" aria-expanded={drawerOpen} id="account-drawer-toggle">
              <Icons.Menu />
            </button>
            <button type="button" className="ac-topbar__info" onClick={() => setDrawerOpen(true)}
              aria-label={`Open account menu, current section ${activeLabel}`}>
              <span className="ac-topbar__section">My Account</span>
              <span className="ac-topbar__arrow" aria-hidden="true">›</span>
              <span className="ac-topbar__active">{activeLabel}</span>
            </button>
          </div>

          {/* Two-column layout: sidebar + content */}
          <div className="ac-layout">

            {/* ── Desktop persistent sidebar ── */}
            <aside className="ac-sidebar-panel" aria-label="Account navigation">
              {/* Header */}
              <div className="ac-sidebar-panel__header">
                <p className="ac-sidebar-panel__title">My Account</p>
                <p className="ac-sidebar-panel__welcome">Welcome back, {firstName}!</p>
                {/* Decorative leaf */}
                <svg className="ac-sidebar-panel__leaf" aria-hidden="true" viewBox="0 0 80 120" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M40 115 C40 115 5 80 5 45 C5 20 20 5 40 5 C60 5 75 20 75 45 C75 80 40 115 40 115Z" fill="rgba(196,160,100,0.22)"/>
                  <path d="M40 115 L40 5" stroke="rgba(196,160,100,0.4)" strokeWidth="1.2"/>
                  <path d="M40 30 C25 38 12 48 5 55" stroke="rgba(196,160,100,0.3)" strokeWidth="1"/>
                  <path d="M40 50 C27 56 16 65 10 73" stroke="rgba(196,160,100,0.25)" strokeWidth="1"/>
                  <path d="M40 70 C29 74 20 82 15 90" stroke="rgba(196,160,100,0.2)" strokeWidth="1"/>
                  <path d="M40 30 C55 38 68 48 75 55" stroke="rgba(196,160,100,0.3)" strokeWidth="1"/>
                  <path d="M40 50 C53 56 64 65 70 73" stroke="rgba(196,160,100,0.25)" strokeWidth="1"/>
                  <path d="M40 70 C51 74 60 82 65 90" stroke="rgba(196,160,100,0.2)" strokeWidth="1"/>
                </svg>
              </div>
              <nav>
                <SidebarNav />
              </nav>
              {/* Bottom artisan strip */}
              <div className="ac-sidebar-panel__footer">
                <p className="ac-sidebar-panel__footer-title">Support Artisans</p>
                <p className="ac-sidebar-panel__footer-sub">Weave a Better Tomorrow ♡</p>
              </div>
            </aside>

            {/* ── Main content ── */}
            <main className="ac-content">{renderContent()}</main>
          </div>
        </Container>
      </div>

      {/* Mobile Drawer overlay */}
      {drawerOpen && (
        <div className="ac-drawer-overlay" onClick={() => setDrawerOpen(false)} aria-hidden="true" />
      )}

      {/* Mobile Drawer panel */}
      <div className={`ac-drawer${drawerOpen ? " ac-drawer--open" : ""}`}
        ref={drawerRef}
        role="dialog" aria-modal="true" aria-label="Account menu">
        <div className="ac-drawer__header">
          <span className="ac-drawer__title">My Account</span>
          <button className="ac-drawer__close" onClick={() => setDrawerOpen(false)}
            aria-label="Close" id="account-drawer-close"><Icons.Close /></button>
        </div>
        {user && (
          <div className="ac-drawer__user">
            <div className="ac-drawer__avatar">{(user.name || "U")[0].toUpperCase()}</div>
            <div className="ac-drawer__user-info">
              <p className="ac-drawer__user-name">{user.name || "Guest"}</p>
              <p className="ac-drawer__user-email">{user.email || ""}</p>
            </div>
          </div>
        )}
        <nav className="ac-drawer__nav" aria-label="Account navigation">
          <SidebarNav onItemClick={() => setDrawerOpen(false)} />
        </nav>
      </div>
    </>
  );
}
