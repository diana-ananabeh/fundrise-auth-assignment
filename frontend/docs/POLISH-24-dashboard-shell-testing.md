
# POLISH-24 — Route-Aware Dashboard Shell: Testing and Verification

## 1. Task Information

| Item | Details |
| --- | --- |
| Project | FundRise-04 |
| Task | POLISH-24 |
| Title | Route-aware dashboard shell |
| Priority | P1 |
| Developer | Hayat Obeidat |
| Reviewer | Omar |
| Branch | feature/polish-24-dashboard-shell |
| Target branch | main |
| Testing date | December 23–24, 2026 |
| Scope | Angular frontend |

## 2. Objective

Improve the shared dashboard layout by replacing static page headings and generic breadcrumbs with dynamic, route-aware page titles and breadcrumbs.

The dashboard shell should identify the currently active page for Admin and Campaign Owner users without duplicating headings already provided by the shared layout.

## 3. Implementation Summary

### 3.1 Typed Route Metadata

Added the DashboardRouteData interface to provide consistent metadata for dashboard routes.

The metadata includes:

- dashboardTitle
- dashboardBreadcrumb
- dashboardHome

Updated route configurations for:

- Admin routes
- Campaign Owner routes
- Financial Reports routes

Existing lazy-loaded components, route paths and authentication guards were preserved.

### 3.2 Dynamic Dashboard Layout

Updated the shared dashboard layout to:

- Read metadata from the active route.
- Support nested routes.
- Update page titles after successful navigation.
- Support direct URL access.
- Display the appropriate breadcrumb for each page.
- Display a single Dashboard breadcrumb on dashboard home pages.
- Provide role-aware dashboard breadcrumb links.
- Remove generic preview and welcome text.

The implementation follows the project's existing Angular Signals and standalone component patterns.

### 3.3 Duplicate Heading Removal

Removed redundant page-level headings from eight feature templates:

1. audit-logs.html
2. categories.component.html
3. jobs.component.html
4. live-campaigns.component.html
5. users.component.html
6. campaign-form.html
7. my-campaigns.html
8. reports.html

The shared dashboard layout now provides the primary page heading.

Existing descriptions, section headings, forms, tables, validation messages, dialogs and business logic were preserved.

The My Campaigns toolbar remains right-aligned after removing its duplicate heading.

The Jobs page retains individual job headings with an improved heading hierarchy.

### 3.4 Scope Boundaries

The following were intentionally not changed:

- Backend API endpoints.
- Database schema.
- Authentication and authorization guards.
- FR-27 Owner Dashboard internals.
- Dashboard dark-mode implementation.
- Dashboard sidebar navigation configuration.

Sidebar navigation repairs are handled separately in POLISH-25.

## 4. Files Changed

### Shared Dashboard Layout

- src/app/layouts/dashboard-layout/dashboard-route-data.ts
- src/app/layouts/dashboard-layout/dashboard-layout.ts
- src/app/layouts/dashboard-layout/dashboard-layout.html
- src/app/layouts/dashboard-layout/dashboard-layout.navigation.spec.ts

### Route Configuration

- src/app/features/admin/admin.routes.ts
- src/app/features/owner/owner.routes.ts
- src/app/features/reports/reports.routes.ts

### Admin Templates

- src/app/features/admin/pages/audit-logs/audit-logs.html
- src/app/features/admin/pages/categories/categories.component.html
- src/app/features/admin/pages/jobs/jobs.component.html
- src/app/features/admin/pages/live-campaigns/live-campaigns.component.html
- src/app/features/admin/pages/users/users.component.html

### Campaign Owner Templates

- src/app/features/owner/pages/campaign-form/campaign-form.html
- src/app/features/owner/pages/my-campaigns/my-campaigns.html

### Reports Template

- src/app/features/reports/pages/reports/reports.html

## 5. Expected Route Titles and Breadcrumbs

| Route | Page Title | Breadcrumb |
| --- | --- | --- |
| /admin/dashboard | Admin Dashboard | Dashboard |
| /admin/users | Manage Users | Dashboard / Manage Users |
| /admin/review | Campaign Review Queue | Dashboard / Campaign Review |
| /admin/campaigns/:id/review | Campaign Review | Dashboard / Campaign Review |
| /admin/campaigns | Campaigns | Dashboard / Campaigns |
| /admin/jobs | Background Jobs | Dashboard / Jobs |
| /admin/categories | Categories | Dashboard / Categories |
| /admin/audit-logs | Audit Log | Dashboard / Audit Log |
| /owner/dashboard | Campaign Owner Dashboard | Dashboard |
| /owner/campaigns | My Campaigns | Dashboard / My Campaigns |
| /owner/campaigns/new | Create Campaign | Dashboard / Create Campaign |
| /owner/campaigns/:id/edit | Edit Campaign | Dashboard / Edit Campaign |
| /reports | Financial Reports | Dashboard / Reports |

## 6. Testing Environment

- Operating system: Windows
- Frontend: Angular standalone application
- Backend: ASP.NET Core Web API
- Database: PostgreSQL
- Browser: Google Chrome / Microsoft Edge
- Frontend URL: http://localhost:4200
- Test users: Admin and Campaign Owner
- Test data: FundRise local demo dataset

## 7. Application Setup

### Backend

Run from the repository root:

```cmd
dotnet run --project src/FundRise.API/FundRise.API.csproj --launch-profile http
```

### Frontend

Run from the frontend directory:

```cmd
ng serve
```

Open:

http://localhost:4200

## 8. Automated Testing

### 8.1 Route Configuration Tests

Command:

```cmd
ng test --watch=false --include="src/app/features/admin/admin.routes.spec.ts" --include="src/app/features/owner/owner.routes.spec.ts"
```

Results:

| Test File | Passed |
| --- | --- |
| admin.routes.spec.ts | 20 |
| owner.routes.spec.ts | 16 |
| Total | 36 |

Status: PASSED

### 8.2 Dashboard Layout Tests

Command:

```cmd
ng test --watch=false --include="src/app/layouts/dashboard-layout/dashboard-layout.spec.ts" --include="src/app/layouts/dashboard-layout/dashboard-layout.navigation.spec.ts"
```

Results:

| Test File | Passed |
| --- | --- |
| dashboard-layout.spec.ts | 7 |
| dashboard-layout.navigation.spec.ts | 10 |
| Total | 17 |

Status: PASSED

The tests cover route-aware behavior, including:

- Admin dashboard home.
- Direct navigation to Admin pages.
- Dynamic titles after route changes.
- Parameterized campaign review routes.
- Campaign Owner dashboard home.
- Navigation from My Campaigns to Create Campaign.
- Direct access to Edit Campaign.
- Financial Reports breadcrumb behavior for both roles.
- Removal of generic welcome text.

### 8.3 Full Frontend Regression Suite

Command:

```cmd
ng test --watch=false
```

Results before synchronizing with the latest main branch:

| Metric | Result |
| --- | --- |
| Test files | 77/77 passed |
| Tests | 1193/1193 passed |
| Failed tests | 0 |
| Duration | 11.33 seconds |

Status: PASSED

### 8.4 Regression Testing After Main Merge

The latest main branch included POLISH-27 Owner Campaign Funding Progress changes.

The feature branch was synchronized using:

```cmd
git fetch origin main
git merge --no-edit origin/main
```

The merge completed without conflicts.

The full frontend test suite was executed again.

| Metric | Result |
| --- | --- |
| Test files | 77/77 passed |
| Tests | 1201/1201 passed |
| Failed tests | 0 |
| Duration | 13.07 seconds |

Status: PASSED

Both POLISH-24 and POLISH-27 changes were preserved.

## 9. Build Verification

Command:

```cmd
ng build
```

Final build results after merging main:

| Metric | Result |
| --- | --- |
| Build status | Successful |
| Build duration | 7.691 seconds |
| Initial JavaScript bundle | 374.65 kB |
| Styles bundle | 322.10 kB |
| Initial total bundle | 696.75 kB |
| Estimated initial transfer size | 131.65 kB |

Application bundle generation completed successfully.

Status: PASSED

## 10. Manual Testing

### 10.1 Admin Pages

| Test Case | Observed Result | Status |
| --- | --- | --- |
| Admin Dashboard | Dashboard heading, KPI cards and charts displayed | PASS |
| Manage Users | Single title, correct breadcrumb and registered users table | PASS |
| Campaign Review Queue | Correct title, breadcrumb and campaign table | PASS |
| Campaigns | Campaign list and filters displayed; duplicate heading removed in source | PARTIAL |
| Background Jobs | Single title, correct breadcrumb and job controls displayed | PASS |
| Categories | Single title, correct breadcrumb and category controls displayed | PASS |
| Audit Log | Single title, correct breadcrumb, filters and activity history displayed | PASS |
| Financial Reports | Single title, correct breadcrumb and export form displayed | PASS |

The Campaigns screenshot was captured while scrolled below the page heading. A full-page title and breadcrumb screenshot remains to be captured.

### 10.2 Campaign Owner Pages

| Test Case | Observed Result | Status |
| --- | --- | --- |
| Owner Dashboard | Correct title and existing dashboard charts displayed | PASS |
| My Campaigns | Single title, correct breadcrumb and campaign actions displayed | PASS |
| Create Campaign - Direct URL | Correct title, breadcrumb and campaign form displayed | PASS |
| Edit Campaign | Correct title, breadcrumb, existing campaign data and rejection message displayed | PASS |
| Financial Reports | Correct title, breadcrumb and export controls displayed | PASS |
| Create Campaign - Sidebar Link | Clicking the sidebar item does not open the form | KNOWN ISSUE |

Manual testing was focused on route-aware titles, breadcrumbs and page rendering.

The results do not claim that every underlying API operation was manually executed.

## 11. POLISH-27 Integration Verification

After merging the latest main branch, the My Campaigns page was reviewed again.

The following were observed:

- My Campaigns displays one main page title.
- The correct breadcrumb remains visible.
- The Refresh and New campaign buttons remain available.
- The new Funding column is displayed.
- Campaign funding progress information is displayed.
- Existing campaign statuses and actions remain visible.

The full frontend test suite and production build passed after integration.

Status: PASSED

## 12. Known Issues and Follow-Up Tasks

### 12.1 Create Campaign Sidebar Link

Observed behavior:

Clicking Create Campaign in the Campaign Owner sidebar does not navigate to the create form.

Direct navigation to:

/owner/campaigns/new

successfully displays the Create Campaign page and its correct breadcrumb.

This indicates a sidebar navigation issue rather than a failure of the route-aware dashboard shell.

Follow-up task:

POLISH-25 — Working dashboard sidebar.

### 12.2 Public Campaign Image Placeholders

Some public campaign cards displayed image placeholders during manual testing.

The cause was not investigated within POLISH-24.

Follow-up task:

NEW-02 — End-to-end regression and release QA.

## 13. Remaining Manual QA Checks

The following checks require separate manual confirmation:

- Dashboard breadcrumb click behavior for both roles.
- Browser refresh of nested dashboard routes.
- Unauthorized role access through direct URLs.
- Responsive dashboard behavior on mobile devices.
- Mobile sidebar opening and closing.
- Browser console verification.
- Complete manual regression of underlying form and API operations.
- Full-page screenshot of the Admin Campaigns title and breadcrumb.

Existing automated tests passed, but these manual checks should not be marked complete until verified.

## 14. Git Commit History

| Commit | Description |
| --- | --- |
| 82fba23 | Add typed route metadata for page titles and breadcrumbs |
| 44ba30c | Implement dynamic page titles and route-aware breadcrumbs |
| 93d6945 | Remove duplicate page headings |

The latest main branch was merged after Commit 3 to incorporate POLISH-27.

The final documentation is included in a separate documentation commit.

## 15. Acceptance Criteria

- [x] Consistent typed route metadata.
- [x] Dynamic page titles based on active routes.
- [x] Route-aware breadcrumbs.
- [x] Direct URL navigation covered by tests and manual checks.
- [x] Nested and parameterized routes covered by automated tests.
- [x] Generic welcome and preview text removed.
- [x] Redundant page headings removed.
- [x] Existing route guards retained.
- [x] Existing dashboard layout and sidebar logic retained.
- [x] Route-aware dashboard navigation tests added.
- [x] Full frontend test suite passed.
- [x] Production build completed successfully.
- [x] Latest main branch integration verified.
- [ ] Remaining manual accessibility and responsive QA completed.
- [ ] Pull request reviewed and approved by a teammate.

## 16. Conclusion

POLISH-24 implements route-aware dashboard titles and breadcrumbs and removes redundant headings across the Admin, Campaign Owner and Financial Reports pages.

The implementation was integrated with the latest main branch without merge conflicts.

All 1201 frontend tests across 77 test files passed, and the Angular production build completed successfully.

The remaining manual QA checks and previously identified sidebar navigation issue are documented for follow-up.

The feature is ready for teammate review.
