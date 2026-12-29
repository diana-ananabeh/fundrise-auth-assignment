# Frontend Template & Styling Rules (For Team & AI Assistants)

We use **Angular 22.3.0** (standalone components, zoneless change detection, plain CSS) with two isolated Bootstrap 5 templates:
- **Public pages (`PublicLayout`):** **Hopewell** (host class `.hw-public`)
- **Admin & Owner dashboards (`DashboardLayout`):** **Concept** (host class `.concept-dashboard`, stripped to layout CSS only)

## Strict Rules (Must Follow in Every PR & AI Prompt)

1. **Never import `bootstrap.bundle.min.js` or jQuery:**
   - Only `bootstrap.min.css` and `bootstrap-icons.min.css` are loaded globally in `angular.json`.
   - All dropdowns, navbar collapses, sidebar toggles, accordions, and modals MUST use **Angular `signal()` / boolean bindings**—never `data-bs-toggle` JavaScript attributes.
2. **Never write unprefixed global styles in `styles.css`:**
   - Do NOT style `body`, `h1`–`h6`, `a`, `.card`, or `.btn-primary` globally.
   - Keep component styles in each component's own `.css` file (default Angular encapsulation) so rules never leak between Public and Dashboard layouts.
3. **Use Bootstrap 5.3 + Bootstrap Icons classes:**
   - Use standard Bootstrap 5 utilities and components (`card`, `table`, `form-control`, `badge`, `btn-primary`, `btn-outline-primary`). They automatically inherit Hopewell's green theme inside `.hw-public` and Concept's indigo/dark-sidebar theme inside `.concept-dashboard`.
   - Use Bootstrap Icons (`<i class="bi bi-..."></i>`), not Font Awesome.
4. **Reuse Concept HTML blocks inside Public pages when needed:**
   - Hopewell does not include login, register, or 404 HTML pages. Copy the Bootstrap 5 form/card markup from Concept's `login.html`, `sign-up.html`, or `404.html` and place it inside `PublicLayout` (`.hw-public`)—do NOT import Concept's CSS file into public components.
5. **Respect File Ownership & Route Seams:**
   - Do **not** edit `app.routes.ts`—add your routes inside your feature's `*.routes.ts` file.
   - Delete the `TEMP` route in `campaigns.routes.ts` (when `FE-15` lands) and `admin.routes.ts` (when `FE-28` lands).
   - Keep both footer credit lines intact (`ThemeWagon / K29Solutions` in `PublicLayout`, `Colorlib` in `DashboardLayout`).
