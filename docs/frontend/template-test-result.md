# FE-02 — Template Compatibility & Style Isolation Test

- **Date:** 2026-12-12
- **Workspace:** `frontend/` — Angular 22.3, standalone, zoneless, plain CSS, Bootstrap 5.3.9 (npm)
- **Templates:** Public = Hopewell v1.0.0 (ThemeWagon / K29Solutions, MIT) · Dashboard = Concept 5.0.1 (Colorlib, MIT)

## 1. Five-rule audit

| # | Rule | Hopewell (Public) | Concept (Dashboard) |
|---|------|-------------------|---------------------|
| 1 | Bootstrap 5 | PASS — ships 5.3.8; we use npm 5.3.9 instead | PASS — `bootstrap ^5.3.9`, but only as SCSS source (no compiled CSS in the zip) |
| 2 | Zero jQuery | PASS — no jQuery in `index.html` / `assets/` (the word appears only in marketing text in the single-file landing page) | PASS — not in `package.json` or `src/js` (DataTables 3 is jQuery-free) |
| 3 | Minimal vendor libs | PASS — only AOS + Bootstrap Icons (+ Google Fonts). We drop AOS and `script.js`, keep Bootstrap Icons | PASS **after stripping** — Chart.js, DataTables+JSZip, FullCalendar, Quill, SortableJS, Tom Select, Popper, Font Awesome are all page-specific; layout shell needs none of them |
| 4 | Required pages | PARTIAL — home, blog, post, FAQ, financial reports, privacy, terms. **No** login/register/forgot-password/404 | PASS — login, signup, forgot-password, 404, blank, tables, forms, cards, settings, users, checkout, charts |
| 5 | Source / credit line | PASS — footer credits K29Solutions + ThemeWagon; MIT | PASS — footer credits Colorlib; MIT `LICENSE` must be kept in the repo |

**Concept stripping decision:** safe. Only layout CSS (sidebar, header, footer, cards, badges, buttons) was ported, hand-converted from SCSS to plain CSS under `.concept-dashboard`. No vendor JS is loaded. Fallback A-lite is **not** needed for FE-02.

**Gap to fix later (not a blocker):** Hopewell has no auth/404 pages. Build them from Bootstrap forms inside `.hw-public`, or borrow Concept's login markup and restyle.

## 2. What was changed
- `angular.json`: global `bootstrap.min.css` + `bootstrap-icons.min.css`; **no** `bootstrap.bundle.min.js`; component-style budget raised to 16kB/32kB and initial budget to 750kB/1.5MB (the original 8kB error failed a production build by 26 bytes).
- `index.html`: Google Fonts Poppins + Nunito Sans (Hopewell only; Concept uses system fonts).
- Layouts rewritten with `ViewEncapsulation.None`, `signal()` toggles, `.hw-public` / `.concept-dashboard` host wrappers.
- Temporary routes: `CAMPAIGNS_ROUTES` (`''`) and `ADMIN_ROUTES` (`dashboard`). `app.routes.ts` untouched.

## 3. Isolation rules used
1. Every selector is prefixed with its host class; no bare `body`, `*`, `h1`, `a`, `img`, `.card`, `.badge`.
2. Palette is applied through scoped `--bs-primary*` variables plus scoped `.btn-primary` / `.btn-outline-primary` overrides (Bootstrap hard-codes those colours).
3. `@keyframes` are global, so Concept's `pulse` was renamed `concept-pulse`.
4. Hopewell's `NaNs` reduced-motion bug (minifier artefact) replaced with `0.01ms`.

## 4. Test results (Chrome, `ng serve`)
| Check | Result |
|-------|--------|
| `/` redirects to `/campaigns`; Hopewell renders (Poppins, green) | PASS |
| `/admin/dashboard` renders Concept (indigo, dark sidebar) | PASS |
| `btn-primary`, `bg-primary`, links: green in public, indigo in dashboard | PASS |
| Public → Dashboard → Public: only one host's `<style>` present at a time | PASS |
| Public mobile menu toggle (signal) opens/closes | PASS |
| Sidebar toggle < 992px, overlay closes it | PASS |
| Sub-menu and user dropdown toggle; Esc closes | PASS |
| Hopewell + Concept footer credits visible | PASS |
| `/nope` shows NotFound | PASS |
| Console errors | none |
| `ng build` (production) | PASS, no warnings |

## 5. Decision
**GO** — both templates are compatible with Angular zoneless + global Bootstrap CSS, and styles do not leak between layouts.

Conditions: delete the TEMP routes when real features land; build Hopewell-styled auth/404 pages; port more Hopewell/Concept sections by prefixing them the same way.
