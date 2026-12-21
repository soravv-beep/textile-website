# Admin manual test script

The admin area stores its changes in browser `localStorage` under versioned keys
(`wovenhaat_admin_products_v1`, `wovenhaat_admin_collections_v1`,
`wovenhaat_admin_journal_v1`, `wovenhaat_admin_enquiries_v1`). Seed data in
`src/data` is never modified, so **Reset to demo data** always brings back the
original catalogue.

Run the backend (`npm --prefix backend run dev`) and frontend (`npm run dev`), then open `http://localhost:5173/login` and sign in with an admin account before visiting `http://localhost:5173/admin`.

## Admin Login Credentials (Local / Dev)

Admin routes (`/admin/*`) are protected by `AdminRoute` and require a signed-in user with `role: "admin"`.

- **Email / Password Admin:**
  - **Email:** `admin@wovenhaat.com`
  - **Password:** `AdminWovenHaat2026!`
- **Google OAuth Admin:**
  - **Email:** `kasabeviraj@gmail.com` (Sign in with Google on `/login`)
- **Create or Promote an Admin via Script:**
  - Configure `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `backend/.env` and run `node scripts/createAdmin.js` inside `backend/` (if the email already exists in MongoDB, the script promotes its `role` to `"admin"`).

Once signed in as an admin, open `/account` and click **Admin Dashboard** in the sidebar (or navigate directly to `http://localhost:5173/admin`). Changes persist to MongoDB via `/api/admin/*` when authenticated as an admin, with `localStorage` fallback in offline/demo mode.

## 1. Dashboard (/admin)

- [ ] KPI cards show the real counts: Products, Collections, Journal posts,
      Orders, Order value and New enquiries. No number is hard-coded.
- [ ] **Orders by status** matches the orders listed under **Orders**; with no
      orders it shows an empty state with an action.
- [ ] **Recent orders**, **Recent products**, **Low stock** (stock ≤ 3) and
      **New enquiries** list real records or clear empty states.
- [ ] On a phone width (≤ 767px) KPI cards become a 2-column grid and panels
      stack with no horizontal scroll.

## 2. Products — add (/admin/products → Add product)

- [ ] Submit the empty form. Inline `role="alert"` errors appear, focus moves to
      the first invalid field (Product name), and an error toast is announced.
- [ ] Type a name; the slug fills automatically. Edit the slug to an existing
      product slug (for example `bhujodi-terracotta-rug`) and submit: an inline
      "already in use" error appears.
- [ ] Add two size rows with different prices; the pricing hint preview shows
      the first size price in `formatINR` (₹).
- [ ] Set old price lower than price: inline error appears.
- [ ] Tick badges (Bestseller / New / Sale), Featured and set Publish state.
- [ ] Images: upload a JPG/PNG. The preview appears, resized to at most 1200px
      on the long side. Confirm the total-size hint and the warning when images
      exceed ~1.5 MB.
- [ ] Add a second image via a `/public` path (for example
      `/product-images-v2/…`), reorder it (Up / Down), set it as main, then
      remove one image. The first image is labelled **Main image**.
- [ ] Submit with empty alt text: inline error per image; fill alt text and
      save. You return to the list with a success toast and focus on the page
      heading.
- [ ] Start editing a product, change the name and click **Cancel**: the
      "Discard unsaved changes?" dialog appears. Close the tab or reload with
      unsaved edits to see the browser's leave warning.

## 3. Products — list, storefront reflection, edit, duplicate, bulk

- [ ] List: search by name/slug, filter by category, status, stock (In stock,
      Low stock ≤ 3, Out of stock), and change sorting. Pagination shows 8 per
      page with Previous/Next.
- [ ] Low-stock rows are highlighted and show a "N left · Low" tag; drafts show
      a **Draft** tag.
- [ ] Open the storefront: the new published product appears in `/shop`,
      `/collections/<category>`, search suggestions/modal and `/product/<slug>`.
      If it is in the first 3 by category/featured logic, it also appears on the
      Home page. Open `/product/<slug>`: sizes, price, images and materials are
      correct; size selection updates the price when size prices differ.
- [ ] Edit the product name and price, save; the storefront shows the new values
      after reload/navigation (the storefront reads the same in-memory store).
- [ ] **Unpublish** from the row actions: status changes to Draft and the
      product disappears from Shop, search, collection pages and Home; the
      direct `/product/<slug>` URL shows the not-found state.
- [ ] **Publish** it again: it returns to the storefront.
- [ ] **Duplicate**: a new draft copy appears (name ends with "Copy", unique
      slug) and does not show on the storefront until published.
- [ ] Select several products with checkboxes (or Select page) and use bulk
      **Unpublish**, **Publish** and **Delete selected**. The delete dialog
      names the number of products.
- [ ] Delete a single product from the row action: the dialog names the item.
      Confirm; the product disappears from the storefront.
- [ ] Graceful fallback: put a product in the cart, wishlist and compare, then
      delete it in admin. Cart/Wishlist/Compare still render the saved snapshot
      and do not crash; a lookbook hotspot for a deleted seed product shows
      "This piece is no longer available." instead of a broken card.
- [ ] On a phone width, the product table is replaced by cards with 48px
      action buttons.

## 4. Collections (/admin/collections)

- [ ] Create a collection: name, slug (auto/editable, unique check), type
      (Category / Themed / Seasonal), description, display order, publish state.
- [ ] Upload a banner image (resized) or enter a `/public` path; the preview
      updates.
- [ ] Product assignment: search products, tick several. Save; `/collections`
      and the collection detail page (`/collections/<slug>`) show only the
      assigned published products, ordered by the chosen display order.
- [ ] Edit a seed collection (for example rename **Rugs** or change its banner):
      `/collections` and the Home category tiles reflect the change. Category
      product pages still resolve by category name.
- [ ] Unpublish or delete a collection: it disappears from `/collections`; for a
      category, its Home tile also disappears. Products remain in the catalogue.
- [ ] Duplicate creates a draft copy with a unique slug.
- [ ] Attempt to reuse an existing slug: inline error.

## 5. Journal (/admin/journal)

- [ ] Create a post: title, auto/unique slug, category (pick or type), date,
      author, excerpt; read time auto-estimates from sections and can be
      overridden or re-estimated with **Auto-estimate**.
- [ ] Cover: upload a file (resized) or enter a `/public` path; add alt text.
- [ ] Sections editor: add sections, move them up/down, remove one (at least
      one stays). Each section needs a heading and at least one paragraph (blank
      line separates paragraphs). Optional image, caption, quote and quote
      author are preserved.
- [ ] Shop the Story product picker: search and tick products.
- [ ] Save and open `/journal`: a published post appears in the list with its
      category, date and read time. Open `/journal/<slug>`: the story renders
      through the unchanged `JournalPost` component (table of contents,
      sections, quote, images, related products).
- [ ] Posts marked **Draft** or deleted disappear from `/journal`, Home's
      journal teaser and search/journal links; the old URL shows "Story not
      found".
- [ ] Edit the first 3 published posts: Home's journal teaser updates.
- [ ] Duplicate creates a draft copy; delete confirmation names the post.

## 6. Orders (/admin/orders)

- [ ] Open **Orders** from the admin sidebar (also reachable from Dashboard).
      Existing orders from `OrdersContext` are listed with ID, customer, date,
      total in `formatINR` and status tag.
- [ ] Search by order ID or customer name/phone; filter by status; sort newest
      or oldest.
- [ ] Open **View details**: items with quantity/size/line totals, shipping
      address, payment method, price breakdown (subtotal, shipping, total) and
      the status timeline are shown.
- [ ] Change status to **Processing** (or any other option) and click **Update
      status**: a toast confirms, the status tag updates and a new timeline
      entry with the current timestamp appears.
- [ ] Open the customer-facing `/orders` page (or reload it): the same order
      shows the updated status and timeline.
- [ ] Cancel an order (`cancelled`), then try updating again: the timeline
      appends each change without altering the order shape.
- [ ] On a phone width, the orders table is replaced by stacked cards.

## 7. Bulk enquiries (/admin/enquiries)

- [ ] Submit a bulk enquiry from `/bulk-orders` (demo fallback saves it to
      `wovenhaat.bulkEnquiries` and shows a reference like `WH-YYMM-XXXX`).
- [ ] Open **Enquiries**: the new enquiry is listed with reference, company,
      quantity, product type, deadline and status **New**. (The screen refreshes
      the store on mount.)
- [ ] Search by reference/company/product type and filter by status.
- [ ] Open **View details**: all payload fields appear. The uploaded-files
      section lists any stored file name; when the fallback did not store one,
      it explains that limitation instead of failing.
- [ ] Change internal status (New / Quoted / Won / Lost), add internal notes and
      click **Save enquiry**: toast confirms. Reopen the enquiry: status and
      notes persist. The list and Dashboard "New enquiries" count update.
- [ ] On a phone width, the table becomes cards.

## 8. Backup, import and reset (Dashboard → Backup & data)

- [ ] Make a few edits (for example add a product, rename a collection, set an
      enquiry to Quoted). Click **Export backup (JSON)**: a file named
      `wovenhaat-admin-backup-YYYY-MM-DD.json` downloads. Confirm it has
      `app: "wovenhaat-admin-backup"`, `version: 1`, `keys` with products,
      collections, journal and enquiries, and no auth/user/order data.
- [ ] Click **Reset to demo data** → confirm. All admin edits disappear, seed
      products/collections/journal return to their original state, and
      enquiries revert to **New** with no notes (the submissions themselves stay
      in the list). Success toast appears and focus moves to the page heading.
- [ ] Click **Import backup** and choose the exported file: counts in the toast
      match, edits are restored in products, collections, journal, and enquiry
      status/notes; storefront reflects the restored data.
- [ ] Import an invalid file (for example a text file or a random JSON object):
      a clear error toast appears and existing data is unchanged.
- [ ] Corrupt-data robustness: in DevTools → Application → Local Storage, set
      `wovenhaat_admin_products_v1` to `{broken json`. Reload `/shop` and
      `/admin/products`: the app falls back to seed data and does not crash.
      Restore by resetting to demo data.
- [ ] Cross-tab sync: open `/admin/products` in two tabs, publish/unpublish in
      one; the other tab updates via the `storage` event.
- [ ] Quota handling: upload several large images until storage is full and
      save; a clear error toast explains that browser storage is full instead
      of silently failing.

## 9. Accessibility checks

- [ ] Tab through each admin screen: sidebar → topbar → page actions → filters →
      bulk bar → table/cards → pagination/form actions. Focus rings are visible.
- [ ] Dialogs (delete confirmation, discard changes, order/enquiry detail)
      trap focus, close on Escape and restore focus to the trigger/heading.
- [ ] All actions on phone layouts have 48px tap targets; toasts and errors are
      announced through `role="alert"` / `aria-live` regions.
- [ ] With "Reduce motion" enabled in the OS, admin transitions and the
      dashboard skeleton animation are disabled.

## 10. Auth boundary

- [ ] Confirm `AuthContext.jsx`, `ProtectedRoute`, `Login.jsx` and the
      `wovenhaat_user` storage key were not changed. Admin routes remain exactly
      as protected/unprotected as before; the missing admin guard is documented
      as a TODO in `AdminLayout` and `App.jsx`.
