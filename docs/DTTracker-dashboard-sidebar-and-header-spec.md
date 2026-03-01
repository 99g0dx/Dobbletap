# DTTracker Dashboard: Sidebar & Page Header Spec

Use this spec to replicate the dashboard layout in DTTracker (or in Dobbletap / any app): **sidebar**, **app header** with toggle menu, and **page header** with back button.

**Breakpoint:** Mobile = width < 1024px | Desktop = ≥ 1024px. Touch targets ≥ 44px.

---

## 1. App header (top bar)

- **Placement:** Fixed at the top of the **main content area** only (not over the sidebar). Full width of the main content column. Height ~56px (`h-14`).
- **Layout (left → right):**
  - **Left:** Hamburger menu button only. Min 40×40px touch target (prefer 44px), rounded (e.g. `rounded-lg`). Icon color light gray, white on hover; optional subtle hover background (e.g. `white/5`–`white/10`).
  - **Center:** Logo + app name (e.g. "DTTracker" / "Dobbletap"), **truly centered**. Use absolute centering (e.g. `left-1/2 -translate-x-1/2`) so the single left icon doesn't pull the center off. Logo and text in a flex row; use `pointer-events-none` on the center block so it doesn't steal taps.
  - **Right:** Optional slot (notifications, profile). If empty, use an invisible spacer with the same width as the left button so the center stays true.
- **Styling:** Bottom border (e.g. `border-white/10`), solid background. No floating elements; the hamburger is inside this bar, not a FAB.
- **Hamburger behavior:** One control for both modes (see §2).

---

## 2. Toggle menu (hamburger) behavior

- **Mobile (< 1024px):**
  - **Tap hamburger:** Toggle the sidebar **drawer** (open ↔ close).
  - When the drawer is open: full-screen **backdrop** (e.g. dark overlay) behind the drawer. Tapping the backdrop closes the drawer.
  - **Closing:** User can close by (1) tapping the hamburger again in the app header, (2) tapping the backdrop, or (3) tapping a **close (X) button in the sidebar header**. The sidebar must have its own close control on mobile.
- **Desktop (≥ 1024px):**
  - **Tap hamburger:** Toggle sidebar between **expanded** (~260px) and **collapsed** (~80px icon-only). Sidebar stays visible; no overlay.
  - Optionally, the toggle can also live **inside the sidebar header** (ChevronLeft when expanded to collapse, Menu when collapsed to expand). If so, the app header hamburger can mirror the same state or be hidden on desktop. One consistent control toggles expand/collapse.

---

## 3. Sidebar behavior

- **Mobile:**
  - **Closed:** Sidebar off-screen (e.g. `translate-x-[-100%]` or `x: -300`). Main content full width.
  - **Open:** Sidebar slides in from the left (e.g. **300px** wide). Fixed, full height, above main content. Backdrop covers main content; clicking backdrop closes drawer.
  - **Sidebar header:** Logo + app name when open. **Must include a close (X) button** on the right so users can dismiss the drawer without reaching for the app header. On mobile only, show X; on desktop, show expand/collapse icon (ChevronLeft or Menu) in that slot.
- **Desktop:**
  - **Expanded:** Sidebar width ~**260px**. Logo, app name, full nav labels, and any bottom section (e.g. profile, settings).
  - **Collapsed:** Sidebar width ~**80px**. Icons only (optional tooltips on hover). Logo and icon-only nav items remain visible.
  - **Persistence:** Sidebar is always visible (no overlay). Main content has a left margin (or flex spacer) equal to the current sidebar width so content never goes under the sidebar.
- **Transitions:** ~150–200ms ease-out for width and slide; ~100–150ms for backdrop fade.

---

## 4. Page header (in content)

- **Placement:** First block inside the **scrollable content area** of each page (below the app header). Not fixed; it scrolls with the page.
- **Layout (left → right):**
  - **Left:** Optional **back button**. When present: rounded ~40×40px (min 44px touch target), light background and border (e.g. `white/5`–`white/10`), chevron-left icon. Tapping it navigates to the **dashboard/home route** (e.g. `/` or `/dashboard`). **Omit on the dashboard/home page.**
  - **Middle:** Page title (e.g. `h1`, large bold) and optional subtitle (smaller, muted), left-aligned. Subtitle can wrap; title can truncate on very small screens. Enough spacing so back button and text don't overlap.
  - **Right (optional):** Action slot (e.g. "Refresh", "New campaign"). Use `flex-shrink-0` so it doesn't squash the title on narrow layouts.
- **Responsive:** Stack title and action vertically on very small screens if needed; keep back button and title row horizontal with enough padding so they never overlap the app header or hamburger.

---

## 5. Content area

- **Below app header:** Main content (including page header and body) lives in a scrollable region that starts directly under the app header. No extra top padding unless you use a floating element (e.g. FAB) elsewhere.
- **Width:** Content can be constrained (e.g. `max-w-7xl`) and centered. Horizontal padding (e.g. `p-4 sm:p-6 lg:p-8`) so content doesn't touch edges on small screens or when the sidebar is collapsed.
- **Sidebar spacer:** On desktop, the main content column uses flex (or grid) so that a spacer or flex child has width equal to the **current sidebar width**. The app header and content start to the right of the sidebar and never sit under it.

---

## 6. Accessibility & UX

- **Hamburger:** `aria-label` that reflects state: "Open menu" / "Close menu" on mobile; "Expand sidebar" / "Collapse sidebar" on desktop.
- **Back button:** `aria-label` e.g. "Back to dashboard".
- **Sidebar close (X):** `aria-label` "Close menu".
- **Touch targets:** Buttons (hamburger, back, X, nav items) at least **44×44px** where possible.
- **Focus:** When the drawer opens on mobile, consider moving focus into the sidebar or to the close button so keyboard users don't tab through the backdrop.

---

## 7. Replication checklist (e.g. for Dobbletap)

When building this in another app (e.g. Dobbletap), confirm:

- [ ] **Layout** – One dashboard layout: sidebar (with its own header), app header bar, scrollable content area with consistent padding.
- [ ] **App header** – Hamburger left, logo + name center, optional right slot; hamburger toggles drawer (mobile) or sidebar width (desktop).
- [ ] **Sidebar** – Mobile: overlay + backdrop + X in sidebar header. Desktop: persistent rail 260px / 80px; spacer for main content.
- [ ] **Page header** – Reusable block: optional back (→ dashboard), title, subtitle, optional action. Used on every non-dashboard page.
- [ ] **Back target** – Back button goes to the app's dashboard/home route (e.g. `/` or `/dashboard`).
- [ ] **No overlap** – Page header and content sit below the app header with enough padding.
- [ ] **Breakpoint 1024px** – Mobile < 1024px (drawer); desktop ≥ 1024px (persistent sidebar).
- [ ] **Labels and touch targets** – As in §6.

---

## 8. Reference in DTTracker

- **App header:** Top bar is in the main content column; hamburger toggles drawer (mobile) or expand/collapse (desktop).
- **Sidebar:** `src/app/components/sidebar.tsx` – mobile overlay drawer, desktop persistent rail; sidebar header has X (mobile) or chevron/menu (desktop).
- **Page header:** Per-page block with optional back (chevron left), title, subtitle, optional action; back omitted on dashboard.
- **Layout:** `src/app/App.tsx` – main content has `lg:ml-*` (or dynamic margin) for sidebar width; content area scrolls below the app header.

Match this behavior so the other app's dashboard feels the same: same app header, same toggle, same sidebar, same page header and back button pattern.
