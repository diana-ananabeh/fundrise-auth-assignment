# FR-05 — Profile UI

Issue: #143

## Implemented Features

- View and edit personal profile information.
- Read-only email address and account role.
- Profile form validation and actionable field errors.
- Profile photo preview and upload.
- File extension, MIME type and size validation.
- Loading, success, and error states.
- Backer-to-CampaignOwner role upgrade.
- Authentication session and header synchronization.
- Profile navigation from Admin and Campaign Owner dashboard menus.
- Warning when the server profile role differs from the authenticated session role.

## API Integration

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | /api/profile | Retrieve profile |
| PUT | /api/profile | Update profile |
| POST | /api/profile/photo | Upload profile photo |
| POST | /api/auth/request-owner | Request Owner role through AuthService |

## Profile Photo Validation

- Supported formats: JPG, JPEG, PNG and WEBP.
- Maximum file size: 2 MB; empty files are rejected.
- A non-empty MIME type must match the supported extension.
- An empty MIME type is allowed; the backend remains responsible for validating actual file content.
- Invalid file metadata or preview creation failure preserves the previous valid selection.
- Relative and absolute avatar URLs are resolved using the shared asset helper.

## Authentication and Session

- Only an authenticated Backer can request the Campaign Owner role.
- AuthService owns the role request and validates the resulting session before emitting success.
- Updated JWT, role, and expiry are saved while existing identity fields are preserved.
- Invalid, expired or outdated upgrade responses cannot replace a valid session.
- The navigation header updates after profile name changes.
- If the server profile role differs from the session role, the UI prompts the user to sign out and sign in again.
- Dashboard users can reach their profile through the header menu.

## Review Improvements

- Confirmed the full feature branch diff includes AuthService and its tests.
- Corrected missing final newlines in the original feature changes.
- Reused the shared URL resolver and improved client-side photo validation.
- Preserved the last valid photo selection when a new file fails validation.
- Improved 400 and 403 error messages and added the session role mismatch warning.
- Centralized owner role requests and session synchronization in AuthService.
- Added dashboard Profile navigation and corresponding regression tests.
- Reused existing public layout theme tokens for profile colors, surfaces, radius and shadows.
- Removed redundant outer profile padding and background; the public layout owns both.

## Automated Testing Results

Verified after the architecture and dashboard navigation changes (commit ac4c0cc):

| Test Suite | Result |
|------------|--------|
| All frontend tests | 498/498 passed |
| Test files | 28/28 passed |
| Profile component tests | 80/80 passed |
| ProfileService tests | 4/4 passed |
| AuthService tests | 55/55 passed |
| Dashboard header tests | 14/14 passed |
| Production build | Passed |

Final CSS-only regression checks are pending local execution.

## Manual Testing

Previously verified during feature implementation:

- [x] Load and edit profile information.
- [x] Verify changes after refreshing.
- [x] Preview and upload profile photo.
- [x] Reject invalid file formats and oversized files.
- [x] Verify navigation header synchronization.
- [x] Verify role-based access.
- [x] Upgrade Backer to CampaignOwner.
- [x] Verify updated JWT and session.
- [x] Verify dashboard access.
- [x] Verify session persistence after refresh.
- [x] Verify role persistence after logout and login.

Final review verification (pending):

- [ ] Check profile layout, buttons, colors, focus indicators and responsive spacing.
- [ ] Open the Profile link from both Admin and Campaign Owner dashboard menus.
- [ ] Repeat the owner upgrade with an eligible test Backer account.
- [ ] Confirm invalid photo selections preserve an existing valid preview.
- [ ] Re-run all frontend unit tests and the production build.
- [ ] Verify final newlines, whitespace checks and the complete GitHub PR diff.

## Verification Commands

Run from the frontend directory:

```bash
ng test --watch=false
ng build
git diff --check
git diff --name-status origin/main...HEAD
git diff --stat origin/main...HEAD
```

## Final Status

Review implementation updated. The architecture regression suite and production build passed.
Final styling regression, visual verification and PR scope checks remain pending.