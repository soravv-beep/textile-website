/**
 * <MobileTabBar /> — phone-only bottom navigation (up to 767px).
 *
 * Five items: Home, Shop, Wishlist, Bag, Account. Links come from ROUTES.
 * Hidden on routes that carry their own sticky action bar or a focused flow
 * (product detail, cart, checkout, bulk orders, login, admin), so only one bar
 * is ever on screen. The visibility rule lives in one helper, isTabBarHidden(),
 * which Layout also uses for the matching bottom padding.
 */
import { NavLink, useLocation } from "react-router-dom";

import { ROUTES } from "../../constants/routes.js";
import { useCart } from "../../context/CartContext.jsx";
import { useWishlist } from "../../context/WishlistContext.jsx";

const ICONS = {
  home: "M4 10.5 12 4l8 6.5V20h-5.5v-5.5h-5V20H4Z",
  shop: "M4 4h7v7H4Zm9 0h7v7h-7ZM4 13h7v7H4Zm9 0h7v7h-7Z",
  wishlist:
    "M12 20.4s-7-4.5-8.8-8.6A5.1 5.1 0 0 1 12 6.1a5.1 5.1 0 0 1 8.8 5.7c-1.8 4.1-8.8 8.6-8.8 8.6Z",
  bag: "M5.5 8.5h13l1 12h-15zM9 8.5V6a3 3 0 0 1 6 0v2.5",
  account: "M12 11a3.4 3.4 0 1 0 0-6.8A3.4 3.4 0 0 0 12 11Zm-7 9c.4-4.2 2.8-6.4 7-6.4s6.6 2.2 7 6.4"
};

const HIDDEN_ROUTES = new Set([
  ROUTES.cart,
  ROUTES.checkout,
  ROUTES.bulkOrders,
  ROUTES.login
]);

const HIDDEN_PREFIXES = ["/product/", "/admin"];

/** True when a route should not show the tab bar. */
export function isTabBarHidden(pathname = "") {
  if (HIDDEN_ROUTES.has(pathname)) return true;
  return HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

const TABS = [
  { to: ROUTES.home, label: "Home", icon: ICONS.home, end: true },
  { to: ROUTES.shop, label: "Shop", icon: ICONS.shop },
  { to: ROUTES.wishlist, label: "Wishlist", icon: ICONS.wishlist, count: "wishlist" },
  { to: ROUTES.cart, label: "Bag", icon: ICONS.bag, count: "cart" },
  { to: ROUTES.account, label: "Account", icon: ICONS.account }
];

export default function MobileTabBar() {
  const { pathname } = useLocation();
  const { count: cartCount } = useCart();
  const { count: wishCount } = useWishlist();

  if (isTabBarHidden(pathname)) return null;

  const counts = { cart: cartCount, wishlist: wishCount };

  return (
    <nav className="mtab" aria-label="Quick navigation">
      {TABS.map(({ to, label, icon, end, count }) => {
        const value = count ? counts[count] : 0;
        return (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `mtab__item${isActive ? " is-active" : ""}`}
          >
            <span className="mtab__icon" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d={icon} />
              </svg>
              {value > 0 && <span className="mtab__badge">{value}</span>}
            </span>
            <span className="mtab__label">{label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
