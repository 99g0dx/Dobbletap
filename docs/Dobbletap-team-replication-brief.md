# Dobbletap Team Brief: Replicate DTTracker’s Dashboard in Dobbletap

**We (Dobbletap)** are replicating **DTTracker’s** dashboard structure. DTTracker is the source; we want our Dobbletap dashboard (sidebar, app header, toggle menu, page header, back button) to behave the same way.

**In this repo we already implemented that pattern in the Admin app** — use it as the local reference for behavior and layout:
- Layout & sidebar: `src/components/Admin/AdminLayout.tsx`
- Page header: `src/components/Admin/PageHeader.tsx`
- Full written spec: `docs/DTTracker-dashboard-sidebar-and-header-spec.md`

---

## What we’re copying from DTTracker

Replicate **DTTracker’s** dashboard behavior in **Dobbletap** components:

1. **App header (top bar)** – One bar at the top of the main content: hamburger left, logo + app name centered, optional right slot. Same bar on every page; not a floating button.
2. **Toggle menu (hamburger)** – One control: on mobile it opens/closes the sidebar overlay; on desktop it expands/collapses the sidebar (wide ↔ narrow).
3. **Sidebar** – Mobile: overlay drawer with backdrop; close via hamburger, backdrop tap, or X in the sidebar header. Desktop: always-visible rail, expanded (~260px) or collapsed (~80px icons only).
4. **Page header (in content)** – Optional back button (chevron left) to dashboard/home, then page title and optional subtitle, then optional action (e.g. Refresh). Use on every non-dashboard page.
5. **No overlap** – Content and page headers sit below the app header and never under the hamburger.

---

## Prompt: replicate DTTracker’s structure in Dobbletap

Use this when implementing (or briefing someone) to build the same structure in Dobbletap:

```
We are replicating DTTracker’s dashboard layout in Dobbletap. Implement the same structure and behavior in Dobbletap’s dashboard components.

**Source:** DTTracker’s dashboard (app header with hamburger, sidebar, page header with back). We want Dobbletap to match it.

**1. App header (top bar)**  
- One bar at the top of the main content area (full width of the content column, not over the sidebar). Height ~56px.  
- **Left:** Hamburger only. Min 40×40px touch target, rounded. Same button: on mobile = open/close sidebar drawer; on desktop = expand/collapse sidebar (260px ↔ 80px).  
- **Center:** Logo + app name (e.g. “Dobbletap”), truly centered (e.g. absolute left-1/2 -translate-x-1/2) so the left icon doesn’t shift the center.  
- **Right:** Optional slot (notifications, profile) or invisible spacer same size as the left button so the center stays centered.  
- Solid background, bottom border. Hamburger lives inside this bar (no floating FAB).

**2. Sidebar**  
- **Mobile (< 1024px):** Overlay drawer (e.g. 300px) from the left. Dark backdrop; close via hamburger, backdrop tap, or **X in the sidebar header**. Sidebar header must have its own close (X) on mobile.  
- **Desktop (≥ 1024px):** Persistent rail. Expanded ≈ 260px (logo + labels) or collapsed ≈ 80px (icons only). Toggle via app header hamburger and/or sidebar header (chevron to collapse, menu to expand). Main content has a spacer equal to sidebar width so content never goes under the sidebar.  
- Transitions: ~150–200ms ease-out for width/slide; ~100–150ms for backdrop fade.

**3. Page header (inside scrollable content)**  
- First block on each page, below the app header. Scrolls with the page.  
- **Left:** Optional back button (chevron left, rounded ~40×40px). Goes to dashboard/home. Omit on dashboard/home.  
- **Middle:** Page title (h1) + optional subtitle. Left-aligned. Subtitle can wrap; title can truncate on small screens.  
- **Right:** Optional action (e.g. “Refresh”, “New campaign”). Don’t squash the title on narrow screens (e.g. flex-shrink-0, stack on small if needed).  
- Padding so back + title never sit under the app header or hamburger.

**4. Content area**  
- Scrollable region starts directly under the app header. Horizontal padding (e.g. p-4 sm:p-6 lg:p-8), optional max-width centered.  
- On desktop, main column is offset by sidebar width so the app header and content never sit under the sidebar.

**5. Consistency**  
- Breakpoint 1024px for mobile vs desktop. Touch targets ≥ 44px.  
- Aria-labels: hamburger “Open menu” / “Close menu” (mobile), “Expand sidebar” / “Collapse sidebar” (desktop); back “Back to dashboard”; sidebar X “Close menu”.

Match DTTracker’s behavior so Dobbletap’s dashboard feels the same: same app header, same toggle, same sidebar, same page header and back button pattern.
```

---

## Checklist (Dobbletap implementation)

When building this in Dobbletap, confirm:

- [ ] **Layout** – One dashboard layout: sidebar (with its own header), app header bar, scrollable content area with consistent padding.
- [ ] **App header** – Hamburger left, logo + name center, optional right slot; hamburger toggles drawer (mobile) or sidebar width (desktop).
- [ ] **Sidebar** – Mobile: overlay + backdrop + X in sidebar header. Desktop: persistent rail 260px / 80px; spacer for main content.
- [ ] **Page header** – Reusable block: optional back (→ dashboard), title, subtitle, optional action. Used on every non-dashboard page.
- [ ] **Back target** – Back button goes to Dobbletap’s dashboard/home route (e.g. `/` or `/dashboard`).
- [ ] **No overlap** – Page header and content sit below the app header with enough padding.
- [ ] **Reference** – When in doubt, match the behavior in `AdminLayout.tsx` and `PageHeader.tsx` (our implementation of DTTracker’s pattern) and the spec in `DTTracker-dashboard-sidebar-and-header-spec.md`.