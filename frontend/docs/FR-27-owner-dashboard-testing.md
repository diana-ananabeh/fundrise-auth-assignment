# FR-27 — Campaign Owner Dashboard UI

## Overview

This feature provides a campaign owner dashboard for monitoring
daily funding activity and pledge counts per reward tier.

The dashboard displays statistics for the selected owner campaign
using data retrieved from the backend API.

## Implemented Features

- Campaign Owner dashboard with lazy-loaded routing.
- Campaign selector containing the owner's campaigns.
- Support for paginated campaign lists.
- Daily funding line chart.
- Horizontal bar chart for pledges per reward tier.
- Local campaign filtering without additional API requests.
- Shared dashboard chart configuration.
- Loading, empty, and error states.
- Retry functionality when API requests fail.
- Accessible data tables for both charts.
- Responsive desktop, tablet, and mobile layouts.
- Campaign Owner route protection.

## API Integration

| Method | Endpoint |
|--------|----------|
| GET | `/api/campaigns/mine` |
| GET | `/api/owner/dashboard/raised-per-day` |
| GET | `/api/owner/dashboard/pledges-per-tier` |

Dashboard statistics are retrieved and filtered locally
using the selected campaign ID.

No unsupported campaign or date query parameters are added
to the dashboard statistics endpoints.

## Automated Testing

### Owner Dashboard Service

- API endpoint validation.
- HTTP request handling.
- Response data handling.
- Error handling.

Total: 12 tests.

### Owner Dashboard Component

- Loading state.
- Default campaign selection.
- Campaign switching without additional API requests.
- Rejection of unknown campaign IDs.
- Paginated campaign retrieval.
- Empty campaign list.
- Missing campaign statistics.
- API error and retry functionality.
- Pending request cancellation.
- Filtering of unrelated campaign statistics.
- Independent handling of available reward-tier statistics.

Total: 11 tests.

### Owner Dashboard Charts Component

- Rendering charts for available datasets.
- Chronological sorting of funding dates.
- Preservation of funding amounts.
- Preservation of reward-tier labels and zero pledge counts.
- Chart updates when campaign data changes.
- Empty daily funding state.
- Empty reward-tier state.
- Chart visibility when all pledge counts are zero.
- Accessible data tables.
- Shared chart configuration.
- Single-day funding activity.
- All-zero daily funding amounts.
- Both datasets empty.
- Long reward-tier names and large pledge counts.

Total: 13 tests.

## Full Frontend Test Results

Command:

```bash
ng test --watch=false
```

Results:

| Metric | Result |
|--------|--------|
| Test files passed | 67 / 67 |
| Tests passed | 1083 / 1083 |
| Failed tests | 0 |
| Test duration | 10.80 seconds |

Status: PASSED

## Production Build

Command:

```bash
ng build
```

Results:

- Application bundle generation completed successfully.
- Owner Dashboard lazy-loaded bundle generated.
- Build duration: 6.971 seconds.

Status: PASSED

## Manual Testing

### Campaign Selection and Chart Rendering

- [x] Owner campaigns are displayed in the campaign selector.
- [x] Campaign statistics update when selecting a campaign.
- [x] Daily funding chart displays real API data.
- [x] Reward-tier chart displays real API data.
- [x] Campaigns without funding display an empty state.
- [x] Reward tiers with zero pledges remain visible.
- [ ] Verify no additional dashboard API requests during
      campaign switching using the browser Network tab.

### Responsive Design

- [x] Desktop layout displays charts side by side.
- [x] Tablet layout displays charts vertically.
- [x] Mobile layout displays charts vertically.
- [x] Charts adapt to different viewport sizes.
- [x] Date labels are limited to improve readability.
- [x] No console errors or warnings during observed
      responsive testing.

### Authorization

Route: `/owner/dashboard`

- [x] Campaign Owner can access the dashboard.
- [ ] Verify Backer access is denied.
- [ ] Verify Admin without the Campaign Owner role
      cannot access the owner dashboard.
- [ ] Verify unauthenticated users are redirected to login.

## Scope

Changes are limited to the Campaign Owner Dashboard feature,
its routing, tests, API service, shared chart configuration,
and testing documentation.

Existing Admin Dashboard and backend implementations
are not modified by this feature.

## Conclusion

The Campaign Owner Dashboard implementation is complete.

All 1083 frontend tests passed successfully, and the production
build completed without errors.

Final manual Network and authorization checks must be
confirmed before marking the remaining checklist items complete.