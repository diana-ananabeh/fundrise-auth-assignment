# FundRise

A simple local crowdfunding platform. Campaign owners create campaigns with a goal, a deadline and reward tiers. An admin approves them, backers pay through PayPal (sandbox), and when the deadline passes the system closes the campaign automatically: Successful if the goal was reached, Failed (with refunds) if not.

Built for the Dalil Academy "Software Beyond Borders" final project.

## Team

| Member | GitHub | What they owned |
|---|---|---|
| (leader) | @OmarSalah885 | Foundation (FND-01 to 05), admin dashboard (FR-25, FR-26), ERD, README |
| | @hayatobeidat | Identity: FR-01, 02, 05, 06, FR-28 reports, demo seed data |
| | @bayan-ishtaiwi | Campaigns: FR-07 to 12, FR-27 |
| | @obeida048 | Payments: FR-16 to 19, 21, 22 |
| | @diana-ananabeh | Social, notifications, jobs: FR-13 to 15, 20, 23, 24, Hangfire jobs |

## Tech stack

ASP.NET Core Web API, EF Core (Code First) + Npgsql, PostgreSQL, JWT, Hangfire (PostgreSQL storage), PayPal REST API (sandbox), QuestPDF, ClosedXML, MailKit, Swagger.
Angular 22.3.0 and Node.js 26.13.1 (Angular 22 supports Node.js ^20.19.0 || ^22.12.0 || >=24.0.0).


## Setup

### 1. Requirements
- .NET SDK (version used in class)
- PostgreSQL + pgAdmin
- Node.js and Angular CLI (frontend phase)
- A PayPal Developer sandbox app (Client ID + Secret)
- A test SMTP inbox (Mailtrap or smtp4dev)
  > **smtp4dev:** configure it to listen on port **2525** (SMTP) so it matches `appsettings.Development.json`.
  > Set `Smtp:Port` in your dev config to whatever port smtp4dev is using.

### 2. Database
Create an empty PostgreSQL database named `fundrise`. Migrations and seed data are applied automatically on first run.

### 3. Secrets
Copy `appsettings.Example.json` to `appsettings.Development.json` (it is git-ignored) and fill in the connection string. Put the rest in User Secrets:

```bash
cd src/FundRise.API
dotnet user-secrets init
dotnet user-secrets set "Jwt:Key" "<a long random string>"
dotnet user-secrets set "PayPal:ClientId" "<sandbox client id>"
dotnet user-secrets set "PayPal:Secret" "<sandbox secret>"
dotnet user-secrets set "Smtp:Password" "<smtp password>"
```

### 4. Backend
```bash
cd src/FundRise.API
dotnet run
```
Swagger: `https://localhost:<port>/swagger` (use the **Authorize** button with the JWT from `/api/auth/login`).
Hangfire dashboard (Admin only): `/hangfire`

## Frontend (`frontend/`)

- **Angular:** 22.3.0
- **Node.js:** 26.13.1
- **Architecture:** Standalone components, zoneless change detection, plain CSS + Bootstrap 5 (`bootstrap@5`)

### Run Locally
```bash
cd frontend
npm install
ng serve
```
Opens at `http://localhost:4200` (expects the backend API running on the `http` profile at `http://localhost:5288`).

## Demo logins

| Role | Email | Password |
|---|---|---|
| Admin | | |
| Campaign Owner | | |
| Backer | | |

## PayPal sandbox test accounts
_Describe which sandbox accounts the demo uses (never put passwords of real accounts here)._

## Demo: triggering the background jobs
_Admin-only endpoint/button that runs each recurring job immediately._

## Database diagram
![ERD](docs/erd.png)

## Screenshots
_At least 5, stored in `docs/screenshots/`._

## How we work
Every task is an issue titled with its ID (`FR-16 Back a campaign`). One branch per issue, a pull request with one approval, no direct pushes to `main`.




---

## Authentication Assignment Addendum (Login, Register & Forgot/Reset Password)

**Author:** Diana Ananabeh (`@diana-ananabeh`)

- **Registration with Role Selection (`RegisterRequest` / `AuthService`):**
  - Users can register as either `Backer` or `CampaignOwner` (`Admin` is strictly rejected by `RegisterRequestValidator`), with `BCrypt` password hashing, duplicate email protection (`409 Conflict`), and `OwnerRoleGrantedAt` recorded for owners.
- **Login & Protected Page Redirect (`Login` / `authGuard`):**
  - Signing in issues a JWT persisted across page refreshes and redirects to the protected `/my-pledges` page (displaying the user's name and `Logout` button). Logging out clears the session and redirects to `/login`.
- **Forgot & Reset Password (`AuthController.cs`):**
  - `POST /api/auth/forgot-password`: Generates a 15-minute single-use token (stored as a SHA-256 hash in `PasswordResetTokens`) and sends the reset link via `IEmailSender` (MailKit / `smtp4dev`). Returns a generic success message regardless of whether the email exists.
  - `POST /api/auth/reset-password`: Validates the token (not expired, not used) and password rules (8+ characters, matching confirmation), hashes the new password with BCrypt, and marks the token as used.
- **Frontend Routes & Navy Theme (`auth.routes.ts`):**
  - `/login`, `/register`, `/forgot-password`, and `/reset-password?token=...` with a coordinated navy gradient theme and navy `favicon.svg`.
- **Required User Secrets (no real values committed):** `ConnectionStrings:DefaultConnection`, `Jwt:Key`, `Smtp:Host`, `Smtp:Port`, `Smtp:PublicBaseUrl`.
