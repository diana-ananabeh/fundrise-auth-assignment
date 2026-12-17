# FR-05 — Profile UI

Issue: #143

## Implemented Features

- View and edit personal profile information.
- Read-only email address.
- Profile form validation.
- Profile photo preview and upload.
- File type and size validation.
- Loading, success, and error states.
- Backer-to-CampaignOwner role upgrade.
- Authentication session and header synchronization.

## API Integration

| Method | Endpoint | Purpose |
|--------|----------|---------|
| GET | /api/profile | Retrieve profile |
| PUT | /api/profile | Update profile |
| POST | /api/profile/photo | Upload profile photo |
| POST | /api/auth/request-owner | Request Owner role |

## Profile Photo Validation

- Supported formats: JPG, JPEG, PNG, WEBP.
- Maximum file size: 2 MB.
- Invalid files are rejected with validation messages.

## Authentication and Session

- Owner role request is available only to Backers.
- Updated JWT, role, and expiry are saved.
- Existing user identity and personal information are preserved.
- The navigation header updates after profile changes.
- Dashboard access becomes available after a successful upgrade.
- Session data persists after refreshing the page.

## Automated Testing Results

| Test Suite | Result |
|------------|--------|
| All frontend tests | 455/455 passed |
| Profile tests | 58/58 passed |
| AuthService tests | 36/36 passed |
| Production build | Passed |

## Manual Testing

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

## Verification Commands

```bash
ng test --watch=false
ng build
```

## Final Status

All acceptance criteria and integration checks passed.
Ready for pull request review.
