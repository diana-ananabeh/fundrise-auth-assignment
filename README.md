# FundRise

A local multi-category crowdfunding platform built by **Group 04 ("Oddly Specific")** for the **Dalil Academy — Software Beyond Borders** final capstone project.

Campaign creators launch projects with a funding goal, deadline, and reward tiers. Administrators review and approve campaigns, backers support projects through PayPal Sandbox and download PDF payment receipts, and background Hangfire jobs automatically close ended campaigns, notify followers of campaigns ending soon, and process PayPal refunds for failed or cancelled campaigns.

---
## Team — Group 04 ("Oddly Specific")

| Member | GitHub | What They Owned |
|---|---|---|
| **Omar Salah** *(Team Lead)* | [@OmarSalah885](https://github.com) | **Setup & Foundation:** `SETUP-01` (Git setup & workflow handbook), `FND-01` (3-project Onion/Layered solution & Swagger), `FND-02` (entities, `AppDbContext` & first PostgreSQL migration), `FND-03` (JWT authentication, role policies & global `ProblemDetails` handler), `FND-04` (startup seed for roles, admin & categories), `FND-05` (shared notification, email & refund queue interfaces/stubs)<br>**Integration & Frontend Core:** `INT-01` (CORS configuration), `INT-02` (PayPal return/cancel URL config), `INT-03` (remove temporary dev controllers), `INT-04` (`OwnerId` & `IsFollowing` on campaign details), `INT-05` (restrict cancelled updates & normalize notification links), `FE-01` (Angular 22 workspace & route skeleton), `FE-02` (template compatibility & style isolation), `FE-08` (shared TypeScript DTO models & `resolveApiAssetUrl` helpers)<br>**Backend Features, Jobs & Bonus:** `FR-21` (idempotent PayPal refunds), `FR-22` (admin `Live` → `Cancelled` transition & refund queueing), `JOB-01` (Hangfire PostgreSQL setup, Admin-only `/hangfire` & manual job triggers), `JOB-02` (Ending-Soon job hardening & unit tests), `BONUS-09` (in-app & email notifications on new campaign questions and owner replies), `BONUS-10` (bonus Swagger verification & documentation)<br>**Admin UI, Theme & Enhancements:** `FE-07` (Admin Categories CRUD UI), `FE-31` (Admin Background Jobs UI), `POLISH-01` (shared theme tokens & WCAG AA contrast), `POLISH-02` (`GET /api/stats/public` endpoint & tests), `POLISH-03` (`RaisedAmount`, `BackersCount` & `CategoryName` campaign projections), `POLISH-23` (modular i18n translation split & parity tests), `UI-ENHANCEMENTS-01` (`#229` Home/Explore card grid, dashboard dark mode & dismissible alerts), `UI-ENHANCEMENTS-02` (`#232` Home hero, live stats band, featured campaign & collage), `FE-26` (`#234` public navbar user avatar pill), `FE-27` (`#237` About page showcase & team portraits), `UI-ENHANCEMENTS-04` (`#238` Indigo & Peach light/dark theme, favicon & QA polish), lazy-loaded `DashboardLayout`, live update image preview, JWT `IsActive` & pledge/follow security hardening, and final Release QA & READMEs |
| **Hayat Obeidat** | [@hayatobeidat](https://github.com) | **Setup & Backend:** `SETUP-01` (Member 2 Git setup & first PR), `FR-01` (register & request Campaign Owner role), `FR-02` (JWT login & credential verification), `FR-05` (profile retrieval, update & magic-byte photo upload), `FR-06` (admin user listing, role assignment & deactivation), `SEED-01` (demo data seeder), `FR-28` (Excel & PDF financial reports), `JOB-03` (expired pending pledge cleanup & tier release), `BONUS-06` (Comment entity, migration, post & list comments API), `BONUS-07` (campaign owner replies `ParentId` API), plus `fix(tests): seed campaign category for audit regression tests`<br>**Frontend:** `FE-04` (dashboard layout shell: sidebar, header, footer & notification bell), `FR-01` (register page & reactive form), `FR-05` (profile page, photo upload & owner upgrade), `FR-06` (admin users management page), `FR-25` (admin dashboard KPI cards UI), `FR-26` (admin dashboard funding charts UI), `FR-27` (owner dashboard page & charts UI), `BONUS-12` (campaign comments & nested replies UI)<br>**Polish, Design Enhancements, Localization & Theme:** `POLISH-24` (route-aware dashboard titles & breadcrumbs), `POLISH-25` (role-based dashboard sidebar navigation & accessibility), `Feature/frontend-design-enhancements` (`#228` UI design enhancements across admin review, live campaigns, jobs, audit log & owner campaigns tables), `NEW-04` (category localization helper & dashboard theme), `NEW-05` (`#224` complete English/Arabic dictionaries & RTL layout across frontend pages), and Indigo & Peach palette rollout across light and dark modes |
| **Bayan Ishtaiwi** | [@bayan-ishtaiwi](https://github.com) | **Setup & Backend:** `SETUP-01` (Member 3 Git setup & first PR), `FR-07` (category CRUD), `FR-08` (campaign CRUD & cover image upload), `FR-09` (reward tiers CRUD), `FR-10` (campaign submit, approve, reject & resubmit review lifecycle), `FR-11` (public campaign search, filter, sort & pagination API), `FR-12` (campaign details API), `FR-27` (owner dashboard analytics API), `BONUS-03` (audit campaign approval, rejection & cancellation), `BONUS-04` (audit PayPal refund operations)<br>**Frontend:** `FE-09` (shared campaign progress bar, status badge & campaign card components), `FE-10` (shared pagination, confirmation dialog & state message components), `FE-15` (public campaigns list & filter UI), `FE-16` (campaign details page UI), `FE-17` (owner create & edit campaign form), `FE-18` (owner reward tiers manager UI), `FE-19` (owner campaign submission & My Campaigns UI), `FE-21` (owner dashboard UI)<br>**Polish:** `POLISH-18` (Explore campaign discovery simplification) & `POLISH-27` (owner campaign funding progress polish) |
| **Obieda Kanani** | [@obeida048](https://github.com) | **Setup & Docs:** `SETUP-01` (Member 4 Git setup & first PR), `DOC-01` (Database ERD `docs/erd.png`), `NEW-01` (verified demo data & `DEMO-SETUP.md`)<br>**Backend — Payments & Receipts:** PayPal Sandbox REST integration, `FR-16` (create pledge & PayPal order with atomic tier reservation), `FR-17` (PayPal payment capture & mark pledge Paid), `FR-18` (My Pledges list & QuestPDF receipts), `FR-19` (campaign pledge validation rules)<br>**Backend — Admin & Auditing:** `FR-25` (Admin Dashboard KPI cards API), `FR-26` (Admin Dashboard monthly charts API), `BONUS-01` (AuditLog entity, migration & `IAuditLogger` service), `BONUS-02` (audit identity & category changes)<br>**Frontend:** `FR-02` / `FR-03` (`AuthService` & login page), `FR-04` (functional route guards & role visibility), `FR-16` (back a campaign panel), `FR-17` (PayPal return & cancel pages), `FR-18` (My Pledges & PDF receipt download UI), `FR-22` (admin cancel live campaign UI), `FR-28` (financial reports Excel/PDF export UI), `BONUS-11` (admin audit log page)<br>**Polish:** `POLISH-04` (admin campaign status tabs, search & filters), `POLISH-19` (reusable campaign card refinements), `POLISH-20` (interactive clickable reward tiers & pre-selection) |
| **Diana Ananabeh** | [@diana-ananabeh](https://github.com) | **Setup & Backend:** `SETUP-01` (Member 5 Git setup & first PR), `FR-13` (follow/unfollow campaigns & followed campaigns list), `FR-14` (post & list campaign updates), `FR-15` (broadcast campaign updates to followers & paid backers), `FR-20` (hourly close-ended campaigns Hangfire job), `FR-23` (in-app notifications & unread counter), `FR-24` (MailKit SMTP HTML email notifications & daily Ending-Soon Hangfire job), `BONUS-05` (admin audit logs query with filters & pagination), `BONUS-08` (hide comment moderation endpoint)<br>**Frontend:** `FE-03` (responsive public header & footer), `FE-06` (auth/error HTTP interceptors, `ProblemDetails` helper & Signal Toast system), `FE-20` (admin campaign review queue UI), `FE-22` (follow button & Followed Campaigns UI), `FE-23` (campaign updates list & post-update form UI), `FE-24` (notification bell & Notifications page UI), `BONUS-13` (comment owner reply & hide moderation actions UI)<br>**Polish & Initial Theme/i18n:** `POLISH-11` (shared page banner & breadcrumb styles), `POLISH-13` (responsive public footer with API categories), `POLISH-14` (About page & header navigation), `POLISH-17` (dedicated Home page at `/`), Hopewell theme styling, and initial `LanguageService` (`EN`/`AR` + RTL/LTR) & `ThemeService` (Dark/Light mode) |

---

## Tech Stack

- **Backend:** .NET 10 (`FundRise.Core`, `FundRise.Infra`, `FundRise.API`), ASP.NET Core Web API, EF Core (Code First) + Npgsql, PostgreSQL, JWT Bearer Authentication, Hangfire (PostgreSQL storage), PayPal REST API (Sandbox), QuestPDF, ClosedXML, MailKit, FluentValidation, Swagger / OpenAPI, xUnit.
- **Frontend (`frontend/`):** Angular 22.3.0 (standalone components, `ChangeDetectionStrategy.OnPush`, zoneless change detection, Signals, `@if` / `@for` control flow), Bootstrap 5 CSS (`bootstrap@5`) + Bootstrap Icons, `ng2-charts` / Chart.js, Vitest.

---

## Setup & Running Locally (Fresh Clone)

### 1. Prerequisites
- [.NET 10 SDK](https://microsoft.com)
- [PostgreSQL](https://postgresql.org) + pgAdmin
- [Node.js](https://nodejs.org) (`^20.19.0 || ^22.12.0 || >=24.0.0`) & Angular CLI (`npm install -g @angular/cli`)
- A [PayPal Developer](https://paypal.com) Sandbox REST app (`ClientId` + `ClientSecret`)
- A local or test SMTP server such as [smtp4dev](https://github.com) (configured on SMTP port `2525`) or [Mailtrap](https://mailtrap.io)

### 2. Create the PostgreSQL Database
Create an empty PostgreSQL database named **`FundRiseDb`** (matching `appsettings.Example.json`). EF Core migrations and initial/demo seed data run automatically when the API starts.

### 3. Configure Secrets (No Secrets Committed)
Copy `src/FundRise.API/appsettings.Example.json` to `src/FundRise.API/appsettings.Development.json` (git-ignored) and set your secrets via .NET User Secrets:

```bash
cd src/FundRise.API
dotnet user-secrets init
dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=FundRiseDb;Username=postgres;Password=<your_postgres_password>"
dotnet user-secrets set "Jwt:Key" "<a_random_secret_string_at_least_32_characters_long>"
dotnet user-secrets set "PayPal:ClientId" "<your_paypal_sandbox_client_id>"
dotnet user-secrets set "PayPal:ClientSecret" "<your_paypal_sandbox_client_secret>"
dotnet user-secrets set "Smtp:Host" "localhost"
dotnet user-secrets set "Smtp:Port" "2525"
dotnet user-secrets set "Smtp:Password" "<your_smtp_password_if_required>"
```

### 4. Run the Backend API
```bash
cd src/FundRise.API
dotnet run
```
- **API Base URL (`http` profile):** `http://localhost:5288`
- **Swagger UI:** `http://localhost:5288/` (click **Authorize** and paste `Bearer <token>` from `POST /api/auth/login`)
- **Hangfire Dashboard (Admin only):** `http://localhost:5288/hangfire`

### 5. Run the Angular Frontend
```bash
cd frontend
npm install
npm start
```
- **Frontend URL:** `http://localhost:4200`

### 6. Run Automated Tests
```bash
# Backend xUnit tests (set FUNDRISE_TEST_POSTGRES to also run live PostgreSQL integration tests)
dotnet test

# Frontend Vitest suite
cd frontend
npm test
```

---

## Demo Logins

When `SeedDemoData` is enabled (`true` by default in development), the application seeds roles, categories, demo users, and sample campaigns across all lifecycle states (`Draft`, `PendingReview`, `Live`, `Successful`, `Failed`, `Cancelled`):

| Role | Email | Password | Notes |
|---|---|---|---|
| **Admin** | `admin@fundrise.local` | `Admin@12345` | Full access to Admin Dashboard, Campaign Review, User Management, Categories, Background Jobs, Financial Reports, and Audit Log |
| **Campaign Owner** | `demo.owner1@fundrise.local` | `Demo@12345` | Owns seeded campaigns; can create/edit campaigns, manage reward tiers, post updates, and reply to Q&A |
| **Backer** | `demo.backer1@fundrise.local` | `Demo@12345` | Can follow campaigns, post questions, pledge via PayPal Sandbox, and download QuestPDF receipts |

*(Additional seeded demo accounts `demo.owner2@fundrise.local`, `demo.owner3@fundrise.local`, and `demo.backer2@fundrise.local` through `demo.backer12@fundrise.local` also use `Demo@12345` — see `DEMO-SETUP.md` for full demo walkthrough notes.)*

---

## PayPal Sandbox Test Accounts

- Configure your PayPal Developer **Sandbox Facilitator / Business** credentials in `PayPal:ClientId` and `PayPal:ClientSecret`.
- During checkout, log into the PayPal Sandbox popup/redirect using a **PayPal Sandbox Personal (Buyer)** test account created in your PayPal Developer Dashboard (never use real PayPal accounts or commit credentials).
- Once approved, PayPal redirects back to `/payments/paypal/return`, which captures the order atomically (`POST /api/payments/{orderId}/capture`), updates campaign progress, and unlocks PDF receipt download under **My Pledges**.

---

## Demo: Triggering Background Jobs Manually

FundRise runs three recurring Hangfire jobs (configured with PostgreSQL storage):
1. **`close-ended-campaigns` (Hourly):** Transitions expired `Live` campaigns to `Successful` (goal met) or `Failed` (goal missed, automatically queueing PayPal Sandbox refunds).
2. **`ending-soon-notifications` (Daily at 08:00 Jordan time / 05:00 UTC):** Notifies campaign followers 24–48 hours before a campaign's deadline.
3. **`cleanup-pending-pledges` (Periodic):** Expires abandoned `Pending` pledges and releases reserved reward tier slots.

To trigger any job immediately during a live demo without waiting for the schedule:
- **Via Admin UI:** Log in as Admin → open **Background Jobs** (`/admin/jobs`) → click **Run Now** on any job card.
- **Via Swagger (`http://localhost:5288/`):** Authenticate as Admin and call the Admin job-trigger endpoints under **Jobs** (`POST /api/admin/jobs/{jobId}/trigger`).

---

## Implemented Features

### Core Functional Requirements (`FR-01` – `FR-28`)
- **Authentication, Profiles & RBAC (`FR-01`–`FR-06`):** Registration, JWT login with active-account and role validation, profile editing, magic-byte validated profile photo uploads, backer-to-owner upgrade, and admin user role/status management.
- **Categories & Campaign Lifecycle (`FR-07`–`FR-12`):** Admin category CRUD, campaign creation/editing with reward tiers and cover image uploads, state machine enforcement (`Draft` → `PendingReview` → `Live` / `Rejected` → `Successful` / `Failed` / `Cancelled`), server-side search/filter/sort/pagination, and public/private campaign details.
- **Social & Notifications (`FR-13`–`FR-15`, `FR-23`, `FR-24`):** Follow/unfollow live campaigns, campaign owner updates broadcast to followers and paid backers, in-app notification bell with unread filtering, and HTML email notifications via MailKit.
- **PayPal Sandbox Pledges, Receipts & Refunds (`FR-16`–`FR-22`):** Atomic reward tier slot reservation, PayPal order creation and idempotent capture, QuestPDF receipt generation, and idempotent PayPal refunds via Hangfire when campaigns fail or are cancelled by an Admin.
- **Dashboards & Financial Reports (`FR-25`–`FR-28`):** Admin KPI cards and monthly funding charts, Campaign Owner per-campaign analytics and tier breakdown charts, and downloadable Excel (`ClosedXML`) and PDF (`QuestPDF`) financial reports.

### Bonus Features (`BONUS-01` – `BONUS-13`)
- **System Audit Log (`BONUS-01`–`BONUS-05`, `BONUS-11`):** Records critical actions (`UserRegistered`, `UserRoleChanged`, `UserDeactivated`, `CategoryCreated/Updated/Deleted`, `CampaignApproved/Rejected/Cancelled`, `PledgeRefunded`) with actor, entity, details, and UTC timestamps; queryable by Admin via `GET /api/admin/audit-logs` (filtered by action, user, entity, and date range) and `/admin/audit-log`.
- **Campaign Q&A Comments, Notifications & Moderation (`BONUS-06`–`BONUS-10`, `BONUS-12`, `BONUS-13`):** Authenticated backers can post top-level questions on live campaigns (`POST /api/campaigns/{campaignId}/comments`), campaign owners can post nested replies (`POST /api/comments/{commentId}/replies`), automatic in-app and email notifications alert campaign owners on new questions and backers on owner replies (`BONUS-09`), and campaign owners or admins can moderate/hide comments (`PATCH /api/comments/{commentId}/hide`).



### Extra Enhancements (`POLISH-01`–`27`, `NEW-01`–`05`, `UI-ENHANCEMENTS-01`–`04`)
- **Full English & Arabic Localization (`EN` / `AR` + RTL — `NEW-05`, `POLISH-23`):** Instant language switcher with mirrored CSS logical properties across public pages, forms, tables, and admin/owner dashboards, backed by automated translation parity tests.
- **Light & Dark Mode — Indigo & Peach Design System (`POLISH-01`, `UI-ENHANCEMENTS-04`):** Shared CSS custom properties (`#2D3250`, `#424769`, `#676F9D`, `#F9B17A`, `#FFFFFF`) with theme-reactive charts, high-contrast badges, and a custom Indigo & Peach SVG favicon.
- **Public & Dashboard Experience (`POLISH-02`–`27`, `UI-ENHANCEMENTS-01`–`03`, `FE-26`, `FE-27`):** Live public stats band, Hopewell-inspired landing page, `/about` showcase with team portraits, synced user avatars in both public and dashboard headers, clickable reward tiers, live image preview on campaign update forms, and lazy-loaded dashboard routing.

- **AI Campaign Pitch & Reward Tier Assistant (`AI-01`–`AI-06`):** Authenticated campaign owners can generate bilingual (English/Arabic) campaign titles, taglines, full descriptions, funding goal recommendations, live category matches, and 3 progressive backer reward tiers via `POST /api/ai/campaign-draft` (powered by Google Gemini Structured Outputs) and apply them directly inside the Create/Edit Campaign form.



---

## Database Diagram

![ERD](docs/erd.png)

---

## Screenshots

*(Stored in `docs/screenshots/`)*

| View | Preview |
|---|---|
| **Home Page (Light Mode)** | ![Home Page](docs/screenshots/01-home-light.png) |
| **Arabic RTL & Dark Mode** | ![Arabic RTL Dark Mode](docs/screenshots/02-home-dark-arabic.png) |
| **Campaign Details, Tiers & Q&A** | ![Campaign Details](docs/screenshots/03-campaign-details-qa.png) |
| **My Pledges & PDF Receipt** | ![My Pledges](docs/screenshots/04-my-pledges-receipt.png) |
| **Admin Dashboard & Charts** | ![Admin Dashboard](docs/screenshots/05-admin-dashboard.png) |
| **Admin Audit Log** | ![Admin Audit Log](docs/screenshots/06-audit-log.png) |

---

## Git Workflow

Every task is tracked as a GitHub issue (`FR-xx`, `BONUS-xx`, `FE-xx`), implemented on a dedicated feature branch, verified with unit and integration tests, and merged into `main` via Pull Request with teammate review.

