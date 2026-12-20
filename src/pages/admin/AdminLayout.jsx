/**
 * AdminLayout — the back-office shell for every /admin route.
 *
 * Desktop: fixed 264px sidebar on --color-chrome + sticky top header.
 * Phone: 56px top bar with a menu button that opens the shared UI-kit Drawer
 * (focus trap, Esc, overlay click, scroll lock and focus restore come from
 * <Drawer />).
 *
 * TODO: Admin routes have no session or role check yet — the admin auth guard
 * is missing. Do not treat this shell as access control. Auth behaviour is
 * intentionally unchanged in this task.
 */
import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";

import { ROUTES } from "../../constants/routes.js";
import { useAuth } from "../../context/AuthContext.jsx";
import { Drawer } from "../../components/ui/Overlay.jsx";
import { syncAdminFromBackend } from "../../services/adminStore.js";

const ICON_PROPS = {
  viewBox: "0 0 24 24",
  width: 20,
  height: 20,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": "true",
};

const NAV_ITEMS = [
  {
    to: ROUTES.adminDashboard,
    label: "Dashboard",
    end: true,
    icon: (
      <svg {...ICON_PROPS}>
        <rect x="3" y="3" width="7" height="7" rx="1.5" />
        <rect x="14" y="3" width="7" height="7" rx="1.5" />
        <rect x="3" y="14" width="7" height="7" rx="1.5" />
        <rect x="14" y="14" width="7" height="7" rx="1.5" />
      </svg>
    ),
  },
  {
    to: ROUTES.adminProducts,
    label: "Products",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M3 7.5 12 3l9 4.5v9L12 21l-9-4.5z" />
        <path d="M3 7.5 12 12l9-4.5" />
        <path d="M12 12v9" />
      </svg>
    ),
  },
  {
    to: ROUTES.adminCollections,
    label: "Collections",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="m12 3 9 5-9 5-9-5 9-5Z" />
        <path d="m3 13 9 5 9-5" />
      </svg>
    ),
  },
  {
    to: ROUTES.adminJournal,
    label: "Journal",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z" />
        <path d="M8 4v13" />
      </svg>
    ),
  },
  {
    to: ROUTES.adminOrders,
    label: "Orders",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M6 3h12l1 5H5z" />
        <path d="M5 8v11a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8" />
        <path d="M9 12h6" />
      </svg>
    ),
  },
  {
    to: ROUTES.adminEnquiries,
    label: "Enquiries",
    icon: (
      <svg {...ICON_PROPS}>
        <path d="M4 5h16v11H8l-4 4z" />
        <path d="M8 9h8" />
        <path d="M8 12.5h5" />
      </svg>
    ),
  },
];

/** Page title from the current admin path. */
function adminTitle(pathname) {
  if (pathname === ROUTES.adminProducts || pathname.startsWith(`${ROUTES.adminProducts}/`)) {
    return "Products";
  }
  if (pathname === ROUTES.adminCollections || pathname.startsWith(`${ROUTES.adminCollections}/`)) {
    return "Collections";
  }
  if (pathname === ROUTES.adminJournal || pathname.startsWith(`${ROUTES.adminJournal}/`)) {
    return "Journal";
  }
  if (pathname === ROUTES.adminOrders) {
    return "Orders";
  }
  if (pathname === ROUTES.adminEnquiries) {
    return "Enquiries";
  }
  return "Dashboard";
}

function initialsOf(name) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "A";
  return words
    .slice(0, 2)
    .map((word) => word[0].toUpperCase())
    .join("");
}

/** Sidebar content, shared by the desktop aside and the phone drawer. */
function AdminNavContent({ onNavigate }) {
  const { user } = useAuth();
  const fullName =
    user?.name ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    "Admin";
  const email = user?.email || "No active session";
  const initials = initialsOf(fullName);

  return (
    <div className="ad-navwrap">
      <Link to={ROUTES.adminDashboard} className="ad-brand" onClick={onNavigate}>
        <span className="ad-brand__mark">WovenHaat</span>
        <span className="ad-brand__sub">Admin</span>
      </Link>

      <nav className="ad-nav" aria-label="Admin">
        <ul className="ad-nav__list">
          {NAV_ITEMS.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `ad-nav__link${isActive ? " is-active" : ""}`
                }
              >
                <span className="ad-nav__icon" aria-hidden="true">
                  {item.icon}
                </span>
                <span className="ad-nav__label">{item.label}</span>
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>

      <div className="ad-sidebar__foot">
        <Link
          to={ROUTES.home}
          className="ad-sitelink"
          target="_blank"
          rel="noopener noreferrer"
          onClick={onNavigate}
        >
          <svg {...ICON_PROPS} width={18} height={18}>
            <circle cx="12" cy="12" r="9" />
            <path d="M3 12h18" />
            <path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z" />
          </svg>
          <span>View site</span>
          <svg {...ICON_PROPS} width={14} height={14}>
            <path d="M7 17 17 7M9 7h8v8" />
          </svg>
        </Link>

        <div className="ad-userbox">
          <span className="ad-avatar" aria-hidden="true">
            {initials}
          </span>
          <span className="ad-userbox__meta">
            <span className="ad-userbox__name">{fullName}</span>
            <span className="ad-userbox__email">{email}</span>
          </span>
        </div>
      </div>
    </div>
  );
}

export default function AdminLayout() {
  const { pathname } = useLocation();
  const { user } = useAuth();
  const [navOpen, setNavOpen] = useState(false);
  const closeNav = useCallback(() => setNavOpen(false), []);
  const title = adminTitle(pathname);

  const fullName =
    user?.name ||
    [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
    "Admin";
  const initials = initialsOf(fullName);

  /* Close the drawer and return to the top of the new page on navigation. */
  useEffect(() => {
    setNavOpen(false);
    window.scrollTo({ top: 0, left: 0 });
  }, [pathname]);

  /* Hydrate admin data from /api/admin/* when signed in as an admin. */
  useEffect(() => {
    if (user?.role === "admin") {
      syncAdminFromBackend({ force: true });
    }
  }, [user?.role]);

  return (
    <div className="ad-layout">
      <a className="skip-link ad-skip" href="#admin-content">
        Skip to main content
      </a>

      <aside className="ad-sidebar" aria-label="Admin sidebar">
        <AdminNavContent />
      </aside>

      <div className="ad-main">
        <header className="ad-topbar">
          <div className="ad-topbar__left">
            <button
              type="button"
              className="ad-menubtn"
              aria-label="Open admin menu"
              aria-haspopup="dialog"
              aria-expanded={navOpen}
              onClick={() => setNavOpen(true)}
            >
              <svg {...ICON_PROPS} width={22} height={22}>
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
            <div className="ad-topbar__titles">
              <span className="ad-topbar__crumb">Admin / {title}</span>
              <span className="ad-topbar__title">{title}</span>
            </div>
          </div>

          <div className="ad-topbar__right">
            <Link
              to={ROUTES.home}
              className="ad-topbar__site"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="View site (opens in a new tab)"
            >
              <svg {...ICON_PROPS} width={18} height={18}>
                <circle cx="12" cy="12" r="9" />
                <path d="M3 12h18" />
                <path d="M12 3a14 14 0 0 1 0 18 14 14 0 0 1 0-18Z" />
              </svg>
              <span>View site</span>
            </Link>

            <Link
              to={ROUTES.account}
              className="ad-topbar__user"
              aria-label={`Account menu for ${fullName}`}
            >
              <span className="ad-avatar" aria-hidden="true">
                {initials}
              </span>
              <span>{fullName}</span>
            </Link>
          </div>
        </header>

        <main id="admin-content" className="ad-content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <Drawer
        open={navOpen}
        onClose={closeNav}
        side="left"
        title="Admin menu"
        className="ad-drawer"
      >
        <AdminNavContent onNavigate={closeNav} />
      </Drawer>
    </div>
  );
}
