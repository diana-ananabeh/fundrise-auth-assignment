# FR-06 — Admin User Management

## Overview

- Issue: #144
- Feature: FE-13
- Branch: feature/fr-06-admin-users-ui
- Developer: Hayat Obeidat

## Implemented Features

- Admin-only user management page.
- Integration with the existing Admin Users API.
- Registered users table.
- Server-side pagination.
- Page size options: 10, 20, and 50.
- Search by name or email.
- Debounced search with a 300ms delay.
- Protection against stale search responses.
- User role assignment.
- Account deactivation.
- Confirmation dialogs for administrative actions.
- Success and error notifications.
- Loading, empty, and error states.
- Retry support.
- Admin self-protection.
- Responsive table and page controls.

## API Integration

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | /api/admin/users | List and search users |
| PUT | /api/admin/users/{id}/role | Change user role |
| PATCH | /api/admin/users/{id}/deactivate | Deactivate user |

## Automated Testing

Commands:

    ng test --watch=false
    ng build

Results:

- Test files: 28 passed.
- Total tests: 430 passed.
- Failed tests: 0.
- Admin Users service tests: 9 passed.
- Users component tests: 30 passed.
- Production build: successful.

## Manual Testing

- [x] Display registered users.
- [x] Search by name.
- [x] Search by email.
- [x] Clear search.
- [x] Navigate between pages.
- [x] Change page size.
- [x] Display user roles and account statuses.
- [x] Change user role with confirmation.
- [x] Cancel role assignment.
- [x] Deactivate an active user.
- [x] Cancel account deactivation.
- [x] Prevent repeated account deactivation.
- [x] Protect the current Admin account.
- [x] Display success notifications.
- [x] Preserve confirmed changes after page refresh.
- [x] Verify desktop layout.
- [x] Verify tablet layout.
- [x] Verify mobile layout.

## Authorization

- Admin-only route protection.
- Administrative actions protected by backend authorization.
- Current Admin account protected from self-deactivation
  and self-role modification.

## Scope Notes

- Account reactivation is outside the current frontend scope.
- Profile management is implemented separately under FR-05.
- Existing shared UI components are reused.
- No unrelated backend changes are included.

## Conclusion

The Admin User Management feature has been implemented.
All 430 automated frontend tests passed, and the
production build completed successfully.
