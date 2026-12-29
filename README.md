# FundRise

A local multi-category crowdfunding platform built by **Group 04 ("Oddly Specific")** for the **Dalil Academy — Software Beyond Borders** final capstone project.

Campaign creators launch projects with a funding goal, deadline, and reward tiers. Administrators review and approve campaigns, backers support projects through PayPal Sandbox and download PDF payment receipts, and background Hangfire jobs automatically close ended campaigns, notify followers of campaigns ending soon, and process PayPal refunds for failed or cancelled campaigns.

---
## Team — Group 04 ("Oddly Specific")

| Member | GitHub | What They Owned (Actual Git History) |
|---|---|---|
| **Omar Salah** *(Team Lead)* | [@OmarSalah885](https://github.com/OmarSalah885) | **Foundation & Integration:** `SETUP-01`, `FND-01`–`FND-05` (solution structure, entities/DbContext/migrations, JWT/policies/global error handler, startup seed, shared interfaces), `INT-01`–`INT-05` (CORS, PayPal URLs, dev cleanup, details fields, update/notification links), `FE-01`, `FE-02`, `FE-08` (Angular 22 workspace, template isolation, TypeScript DTOs & helpers)<br>**Backend Features & Jobs:** `FR-21` (idempotent PayPal refunds), `FR-22` (campaign cancellation & refund queueing), `JOB-01` (Hangfire setup, Admin-only `/hangfire` & manual triggers), `JOB-02` (Ending-Soon job hardening & tests), `BONUS-09` (comment & reply notifications)<br>**Admin UI, Theme & Enhancements:** `FE-07` (Admin Categories UI), `FE-31` (Admin Background Jobs UI), `POLISH-01`–`POLISH-03` (theme tokens, public stats API, campaign response progress fields), `POLISH-23` (i18n split & parity tests), `UI-ENHANCEMENTS-01` & `02` (`#229`, `#232` Home/Explore redesign & dark mode), `FE-26` (`#234` navbar user avatar), `FE-27` (`#237` About showcase), `UI-ENHANCEMENTS-04` (`#238` Indigo & Peach theme, favicon & QA polish), lazy dashboard routing, security hardening, and final README/Release QA |
| **Hayat Obeidat** | [@hayatobeidat](https://github.com) | **Identity & Admin Users:** `FR-01` (register & owner upgrade), `FR-02` (JWT login), `FR-05` (profile & magic-byte photo upload), `FR-06` (admin user management), `SEED-01` (demo data seeder), `FE-11` (register UI), `FE-19` (profile UI), `FE-18` (admin users UI)<br>**Reports, Cleanup & Bonus Q&A:** `FR-28` (Excel & PDF financial reports), `JOB-03` (expired pending pledge cleanup), `BONUS-06` (campaign comments API), `BONUS-07` (owner replies API), `BONUS-12` (campaign comments & nested replies UI)<br>**Dashboards, Theme & Localization:** `FE-04` (dashboard shell/header/sidebar), `FE-25` & `FE-26` (Admin Dashboard KPIs & charts UI), `FE-27` (Owner Dashboard UI), `POLISH-24` & `POLISH-25` (dynamic page titles, breadcrumbs & sidebar navigation), `NEW-05` (`#224` full EN/AR localization dictionaries & category localization), and Indigo & Peach theme token rollout |
| **Bayan Ishtaiwi** | [@bayan-ishtaiwi](https://github.com) | **Campaigns & Categories:** `FR-07` (category CRUD), `FR-08` (campaign CRUD & image upload), `FR-09` (reward tiers CRUD), `FR-10` (campaign review lifecycle), `FR-11` (public campaign search/filter/sort/paging API), `FR-12` (campaign details API)<br>**Dashboard, Audit & Public/Owner UIs:** `FR-27` (owner dashboard API), `BONUS-03` (audit campaign moderation), `BONUS-04` (audit PayPal refunds), `FE-09` & `FE-10` (shared progress bar, status badge, campaign card, pagination, confirm dialog & state message components), `FE-15` (public campaigns list UI), `FE-16` (campaign details UI), `FE-21` (owner campaign form, reward tiers & My Campaigns UI), `POLISH-18` & `POLISH-27` (Explore discovery & owner funding progress) |
| **Obieda Kanani** | [@obeida048](https://github.com) | **Backend — Payments & Receipts:** PayPal Sandbox integration, `FR-16` (Create Pledge & PayPal Order), `FR-17` (PayPal Capture & Mark Pledge Paid), `FR-18` (My Pledges & QuestPDF Receipts), `FR-19` (Pledge Rules)<br>**Backend — Admin & Auditing:** `FR-25` (Admin Dashboard KPI Cards), `FR-26` (Admin Dashboard Charts Data), `BONUS-01` (Audit Log Entity & Service), `BONUS-02` (Audit Identity & Category Changes)<br>**Documentation & Setup:** `DOC-01` (Database ERD `docs/erd.png`), `SETUP-01` (Member 4 Git Setup & First PR)<br>**Frontend:** `FR-02` / `FR-03` (`AuthService` & Login), `FR-04` (Route Guards), `FR-16` (Back a Campaign Panel), `FR-17` (PayPal Return & Cancel Pages), `FR-18` (My Pledges & PDF Receipt), `FR-22` (Admin Cancel Live Campaign), `FR-28` (Reports Export), `BONUS-11` (Admin Audit Log Page)<br>**Polish & Enhancements:** `POLISH-04` (Admin Campaign Search & Filters), `POLISH-19` (Reusable Campaign Cards), `POLISH-20` (Interactive Reward Tiers & Pre-selection), `NEW-01` (Verified Demo Data & `DEMO-SETUP.md`) |
| **Diana Ananabeh** | [@diana-ananabeh](https://github.com) | **Social, Notifications & Jobs:** `FR-13` (follow/unfollow campaigns), `FR-14` (post campaign updates), `FR-15` (broadcast updates to followers & backers), `FR-20` (hourly close-ended campaigns job), `FR-23` (in-app notifications & unread counter), `FR-24` (MailKit SMTP email notifications & Ending-Soon job)<br>**Audit, Moderation & Frontend UIs:** `BONUS-05` (admin audit log filter/pagination endpoint), `BONUS-08` (hide comment moderation endpoint), `BONUS-13` (comment reply & hide moderation UI), `FE-03` (public header/footer), `FE-06` (auth/error interceptors, `ProblemDetails` helper & Signal Toast system), `FE-20` (admin review queue UI), `FE-22` (follow button & Followed Campaigns UI), `FE-23` (campaign updates & post-update UI), `FE-24` (notification bell & page UI), `POLISH-11`, `POLISH-13`, `POLISH-14`, `POLISH-17` (Home, About & responsive footer), and initial EN/AR RTL & Dark Mode toggles |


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

