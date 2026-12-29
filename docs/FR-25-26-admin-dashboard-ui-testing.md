# FR-25/26 - Admin Dashboard UI Testing

## Issue

- Issue: #145
- Feature: Admin Dashboard KPIs and Charts
- Frontend task: FE-28
- Branch: `feature/fr-25-26-admin-dashboard-ui`
- Developer: Hayat Obeidat
- Testing date: December 18, 2026

## 1. Feature Overview

The Admin Dashboard provides an overview of platform
performance and campaign funding activity using real
backend data.

The dashboard includes:

- Live campaigns count.
- Amount raised during the current month.
- Campaign success rate over the last 90 days.
- Backers count during the current month.
- Monthly funding chart for the last six months.
- Live campaign funding percentage chart.
- Expandable chart data tables.
- Responsive design.
- Loading, empty and error states.
- Independent retry functionality.

## 2. Template Integration

The Modernize Bootstrap template styling was adapted
for the Admin Dashboard KPI and chart cards.

The integration preserves the existing shared FundRise
dashboard layout, header, sidebar and footer.

The Modernize styles are scoped to the dashboard
to avoid affecting other application pages.

Template license:

`frontend/public/assets/modernize/LICENSE.txt`

Stylesheet:

`frontend/src/styles/modernize-dashboard.css`

## 3. Dependencies

| Dependency | Version |
|---|---|
| Angular Core | 22.3.3 |
| Angular CDK | 22.3.4 |
| Chart.js | 4.6.3 |
| ng2-charts | 11.0.0 |

Exact chart dependency versions are recorded in
package.json and package-lock.json.

Only the required Chart.js components are registered
inside the dashboard chart feature.

## 4. API Integration

All requests use the existing AdminDashboardService
and the application's authentication infrastructure.

| Method | Endpoint | Status |
|---|---|---|
| GET | /api/admin/dashboard/kpis | 200 OK |
| GET | /api/admin/dashboard/raised-per-month | 200 OK |
| GET | /api/admin/dashboard/campaigns-funding | 200 OK |

The dashboard route is protected by the existing
authentication and Admin role guards.

Frontend route:

`/admin/dashboard`

## 5. Automated Testing

### Dashboard API Service

- [x] Requests the correct API endpoints.
- [x] Preserves backend KPI values.
- [x] Handles valid zero values.
- [x] Preserves chronological monthly data.
- [x] Preserves funding percentages greater than 100%.
- [x] Handles empty datasets.
- [x] Propagates API errors.

Result: 9/9 tests passed.

### Dashboard KPI Component

- [x] Loads KPI data.
- [x] Displays all four KPI cards.
- [x] Formats USD amounts correctly.
- [x] Formats percentages correctly.
- [x] Displays valid zero values.
- [x] Uses the scoped Modernize theme.
- [x] Includes the dashboard charts component.
- [x] Handles errors and retry behavior.
- [x] Prevents duplicate requests.
- [x] Cancels pending requests on destruction.

Result: 9/9 tests passed.

### Dashboard Charts Component

- [x] Requests both chart endpoints.
- [x] Displays independent loading states.
- [x] Preserves six chronological months.
- [x] Preserves exact funding amounts.
- [x] Handles zero-value datasets.
- [x] Preserves percentages above 100%.
- [x] Displays empty states.
- [x] Handles independent API errors and retries.
- [x] Prevents duplicate requests.
- [x] Cancels pending requests on destruction.

Result: 9/9 tests passed.

The chart unit tests isolate the canvas directive
to validate API behavior, data mapping and Angular
component bindings. Actual chart rendering was
verified separately through manual browser testing.

### Admin Route Guards

- [x] Redirects unauthenticated users to login.
- [x] Rejects Backer access.
- [x] Rejects Campaign Owner access.
- [x] Allows Admin access.

Result: 4/4 dashboard-specific route tests passed.

### Full Frontend Regression Suite

Command:

```bash
ng test --watch=false
```

Results:

| Metric | Result |
|---|---|
| Test files | 53/53 passed |
| Total tests | 787/787 passed |
| Failed tests | 0 |

## 6. Manual API Verification

All three dashboard endpoints returned HTTP 200
when requested using an authorized Admin account.

### KPI Verification

| KPI | API Value | UI Value | Result |
|---|---:|---:|---|
| Live campaigns | 3 | 3 | Passed |
| Raised this month | 0 | $0.00 | Passed |
| Success rate | 50 | 50% | Passed |
| Backers this month | 0 | 0 | Passed |

### Monthly Funding Verification

| Month | API Amount | UI Amount | Result |
|---|---:|---:|---|
| 2026-07 | 2200 | $2,200.00 | Passed |
| 2026-08 | 2650 | $2,650.00 | Passed |
| 2026-09 | 1225 | $1,225.00 | Passed |
| 2026-10 | 1650 | $1,650.00 | Passed |
| 2026-11 | 1975 | $1,975.00 | Passed |
| 2026-12 | 0 | $0.00 | Passed |

The six-month chart and expandable funding table
displayed the same values as the backend response.

### Campaign Funding Verification

| Campaign | Goal | Raised | Funded | Result |
|---|---:|---:|---:|---|
| Support Local Artisans | $2,500 | $0.00 | 0% | Passed |
| Mobile Health Clinic | $6,000 | $0.00 | 0% | Passed |
| Green Amman Initiative | $4,000 | $0.00 | 0% | Passed |

All current live campaigns have zero funding.

The corresponding zero-length chart bars are
expected behavior and do not indicate an error.

The campaign data table displays the full campaign
titles, raised amounts, goals and funding percentages.

The recorded values are a snapshot of the local
demo database on the testing date and may change
as new campaigns and pledges are created.

## 7. Manual UI Testing

| Scenario | Result |
|---|---|
| Admin Dashboard opens successfully | Passed |
| Four KPI cards render correctly | Passed |
| Monthly funding chart renders | Passed |
| Campaign funding chart renders | Passed |
| Monthly chart tooltip displays exact amount | Passed |
| Monthly funding data table expands | Passed |
| Campaign funding data table expands | Passed |
| Zero-value funding is displayed correctly | Passed |
| Existing dashboard layout preserved | Passed |
| Browser application errors | None observed |

Nonzero campaign funding tooltip verification
was not performed manually because the current
live campaign dataset contains only zero values.

Nonzero funding and funding percentages above 100%
are covered by automated data-mapping tests.

## 8. Responsive Design

Responsive behavior was checked using Chrome DevTools.

| Viewport | Result |
|---|---|
| Desktop - 1440px | Passed |
| Tablet - 768px | Passed |
| Mobile - 390px | Passed |

The dashboard cards and charts adapt to the viewport
using the existing Bootstrap responsive grid.

The expandable tables use responsive containers.

## 9. Production Build

Command:

```bash
ng build
```

Result: Successful.

| Metric | Before Charts | After Charts |
|---|---:|---:|
| Initial bundle size | 669.91 kB | 670.15 kB |
| Estimated transfer size | 126.35 kB | 126.46 kB |

The initial bundle increased by only 0.24 kB.

The chart code remains part of the lazy-loaded
Admin Dashboard feature.

## 10. Security and Compatibility

- Existing JWT authentication is preserved.
- Existing Admin route protection is preserved.
- No backend changes were required.
- No hardcoded production KPI or chart values.
- No duplicate chart requests while loading.
- Pending subscriptions are cancelled on destruction.
- Existing shared dashboard layout is preserved.
- Modernize styles are isolated from other pages.
- npm installation completed with zero reported
  vulnerabilities at the time of installation.

## 11. Final Result

The Admin Dashboard KPIs and Charts feature is
implemented and ready for pull request review.

All 787 frontend automated tests passed.
The production build completed successfully.
All three API endpoints returned HTTP 200.
Dashboard values matched the backend responses.
Responsive dashboard rendering was verified at
desktop, tablet and mobile viewport widths.