
# BONUS-12 — Campaign Comments UI and Nested Replies

## 1. Overview

- Issue: #147
- Feature: Campaign Comments UI and Nested Replies
- Branch: `feature/bonus-12-campaign-comments-ui`
- Developer: Hayat Obeidat
- Testing date: December 20, 2026
- Framework: Angular
- Backend: ASP.NET Core Web API
- Database: PostgreSQL

## 2. Implementation Scope

This feature provides a Questions & Answers section
on the campaign details page.

Implemented functionality:

- Display campaign questions.
- Display author information and creation dates.
- Display nested campaign owner replies.
- Allow authenticated users to submit questions.
- Provide a login prompt for anonymous visitors.
- Validate question content.
- Support pagination.
- Refresh comments after successful submission.
- Display loading, empty, error, and retry states.
- Integrate BONUS-13 reply and hide actions.
- Apply role-based access controls.
- Prevent unsafe HTML rendering.
- Handle campaign navigation and pending requests.

No backend changes were introduced.

## 3. API Integration

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/campaigns/{campaignId}/comments` | Retrieve paginated comments |
| POST | `/api/campaigns/{campaignId}/comments` | Submit a question |
| POST | `/api/comments/{id}/reply` | Submit an owner reply |
| PATCH | `/api/comments/{id}/hide` | Hide a comment or reply |

### Pagination

- Default page: 1
- Page size: 10
- Pagination applies to top-level questions.
- Replies are displayed under their parent question.
- The question count represents visible top-level questions.
- Hidden comments and replies are filtered by the backend.

### Question Validation

- Question text is required.
- Whitespace-only questions are rejected.
- Maximum length: 1,000 characters.
- Leading and trailing whitespace is trimmed before submission.
- Duplicate submissions while a request is pending are prevented.
- Failed requests preserve the entered question.

## 4. Role-Based Permissions

| Action | Visitor | Backer | Campaign Owner* | Admin |
|---|---|---|---|---|
| View public questions | Yes | Yes | Yes | Yes |
| Post a public question | No | Yes | Yes | Yes |
| Reply as campaign owner | No | No | Yes | No |
| Hide comments | No | No | Yes | Yes |
| View accessible non-public campaign comments | No | No | Yes | Yes |

*Owner-specific permissions require the authenticated
user to be the actual owner of the campaign and have
the CampaignOwner role.

Public campaign statuses include:

- Live
- Successful
- Failed

Question submission is restricted to public campaigns.

The backend remains responsible for enforcing
authorization and campaign visibility rules.

## 5. Manual Testing

### TC-01 — Anonymous Visitor

Steps:

1. Log out of the application.
2. Open a public campaign details page.
3. Scroll to Questions & Answers.

Expected results:

- Existing questions are visible.
- A login prompt is displayed.
- The question submission form is unavailable.
- Reply and Hide actions are unavailable.

Result: PASS

### TC-02 — Empty Comments State

Steps:

1. Open a campaign without visible questions.
2. Scroll to Questions & Answers.

Expected results:

- The question count displays zero.
- The message "No questions yet" is displayed.

Result: PASS

### TC-03 — Authenticated Backer

Steps:

1. Log in as Backer 12.
2. Open `/campaigns/5`.
3. Scroll to Questions & Answers.

Expected results:

- The question submission form is displayed.
- The character counter is displayed.
- The Post question button is available.
- Owner moderation actions are unavailable.

Result: PASS

### TC-04 — Empty Question Validation

Steps:

1. Leave the question field empty.
2. Click Post question.

Expected results:

- A validation message is displayed:
  "Comment text is required."
- No question is created.

Result: PASS

### TC-05 — Submit a Valid Question

Steps:

1. Enter the following question:

   When will the campaign rewards be delivered?

2. Click Post question.

Expected results:

- The question is submitted successfully.
- A success message is displayed.
- The question field is cleared.
- The submitted question is displayed.
- The question count increases.
- Author information and creation date are displayed.

Result: PASS

### TC-06 — Question Persistence

Steps:

1. Submit a valid question.
2. Refresh the browser.
3. Return to Questions & Answers.

Expected result:

- The submitted question remains visible.

Result: PASS

### TC-07 — Public Question Visibility

Steps:

1. Submit a question as an authenticated user.
2. Log out.
3. Reopen the same campaign.

Expected results:

- The submitted question remains visible.
- The login prompt replaces the question form.
- Moderation actions are unavailable.

Result: PASS

### TC-08 — Non-Owner Permissions

Steps:

1. Log in as a Campaign Owner who does not own
   the selected campaign.
2. Open the campaign details page.
3. Inspect the existing questions.

Expected results:

- Public questions are visible.
- Owner-specific Reply and Hide actions are unavailable.

Result: PASS

### TC-09 — Actual Campaign Owner Reply

Steps:

1. Identify the actual campaign owner.
2. Log in using the owner's account.
3. Open the campaign details page.
4. Reply to an existing question.

Expected results:

- The Reply action is available.
- The reply is submitted successfully.
- The reply appears under the parent question.
- Owner reply information is displayed.

Result: PASS — reported during manual testing.

### TC-10 — Hide Confirmation

Steps:

1. Log in as an authorized owner or Admin.
2. Click Hide on an existing comment.

Expected results:

- A confirmation dialog is displayed.
- Cancel and Hide actions are available.
- Cancelling does not hide the comment.

Result: PASS

The confirmation dialog was verified manually.
Cancellation behavior is also covered by automated tests.

### TC-11 — Administrator Moderation

Steps:

1. Log in as FundRise Admin.
2. Open the campaign details page.
3. Click Hide on an existing question.
4. Confirm the action.

Expected results:

- The question is removed from the visible list.
- Its replies are no longer displayed.
- The visible question count decreases.
- The empty state appears if no questions remain.

Result: PASS

### TC-12 — Hidden Comment Persistence

Steps:

1. Hide an existing question.
2. Refresh the browser.
3. Log out and reopen the campaign.

Expected result:

- The hidden question remains unavailable to visitors.

Result: PASS — reported during manual testing.

### TC-13 — Pagination

Steps:

1. Open a campaign with more than 10 visible questions.
2. Navigate between pages.
3. Hide a question on the current page when authorized.

Expected results:

- Questions are loaded for the selected page.
- Replies remain associated with their parent question.
- Pagination updates when the visible question count changes.
- Invalid empty pages are handled correctly.

Result: PASS — reported during manual testing
and covered by automated tests.

### TC-14 — Responsive Layout

Tested viewport widths:

- 320px
- 375px
- 768px
- 1440px

Expected results:

- Question cards remain readable.
- The question form fits the available width.
- Moderation controls remain accessible.
- No unintended horizontal overflow occurs.

Result: PASS — reported during manual testing.

## 6. Automated Testing

### Targeted Test Coverage

| Test Suite | Passed |
|---|---:|
| Campaign comments service | 8 |
| Campaign comments component | 16 |
| Post comment form component | 11 |
| Campaign comments actions integration | 10 |
| Existing comment actions component | 10 |
| Campaign details component | 45 |
| Total | 100 |

The targeted suites contain 100 passing tests,
including existing regression tests and 53 tests
introduced for this feature.

### Covered Scenarios

- API endpoint and request parameter correctness.
- Paginated comment retrieval.
- Loading, empty, error, and retry states.
- Author information and timestamps.
- Nested reply rendering.
- Safe rendering of HTML-like question content.
- Authentication and role-based action visibility.
- Empty and whitespace-only question validation.
- Rejection of questions longer than 1,000 characters.
- Acceptance of exactly 1,000 characters.
- Successful question submission.
- Prevention of duplicate pending submissions.
- Preservation of question content after request failures.
- Authentication error handling.
- Successful owner replies.
- Hide confirmation and cancellation.
- Hide request failure handling.
- Refresh after successful reply or hide.
- Pagination recovery after hiding the final item on a page.
- Cancellation of outdated requests.
- Component destruction and request cleanup.
- Campaign identity changes.
- Access to public and accessible non-public campaigns.
- Preservation of campaign details if comments fail to load.

## 7. Full Regression Testing

### Before Synchronizing with Main

| Metric | Result |
|---|---|
| Test files | 68/68 passed |
| Tests | 1,092/1,092 passed |
| Failed tests | 0 |
| Duration | 11.51 seconds |

### After Synchronizing with Main

Command:

```bash
ng test --watch=false
```

Final regression results:

| Metric | Result |
|---|---|
| Test files | 71/71 passed |
| Tests | 1,136/1,136 passed |
| Failed tests | 0 |
| Duration | 10.20 seconds |

Status: PASS

No frontend regression failures were detected.

## 8. Production Build

Command:

```bash
ng build
```

The production build completed successfully
before synchronization with main.

- Build duration: 7.807 seconds
- Initial bundle size: 682.12 kB
- Estimated transfer size: 129.22 kB
- Build errors: None
- Output directory: `dist/fundrise-web`

The final post-merge production build should also
be verified before PR approval.

## 9. Code Quality

- Standalone Angular components.
- Angular signals for reactive state management.
- Typed API requests and responses.
- Reusable components.
- Separation of UI and API services.
- Request cancellation and lifecycle cleanup.
- Safe Angular text interpolation.
- Consistent formatting using Prettier.
- Existing project styling conventions.
- No unnecessary backend modifications.

## 10. BONUS-13 Integration

The existing CommentActionsComponent is reused
without modifying its implementation.

Integration inputs:

- Comment
- Current user ID
- Current user role
- Campaign owner ID

Integration outputs:

- `replyCreated`
- `commentHidden`

Successful reply and hide events trigger a refresh
of the relevant comments page.

## 11. Known Limitation

Campaign owner moderation controls are currently
restricted to public campaigns.

The backend supports owner hide operations on
non-public campaigns, but the existing comment
actions component does not independently expose
campaign-status-based reply and hide permissions.

Admin moderation remains available on accessible
non-public campaigns.

This can be addressed through a future extension
of the BONUS-13 integration contract.

## 12. Git Synchronization

The feature branch was synchronized with `origin/main`.

- Main branch changes merged successfully.
- No merge conflicts occurred.
- Local formatting changes were restored successfully.
- Full regression tests passed after the merge.

## 13. Acceptance Criteria

- [x] Public comments are displayed.
- [x] Nested replies are supported.
- [x] Author information and timestamps are displayed.
- [x] Authenticated users can submit questions.
- [x] Anonymous users receive a login prompt.
- [x] Question validation is implemented.
- [x] Pagination is supported.
- [x] Comments refresh after successful submission.
- [x] Loading, empty, error, and retry states are supported.
- [x] Comment content is safely rendered.
- [x] BONUS-13 reply and hide actions are integrated.
- [x] Hidden comments are excluded from the visible list.
- [x] Automated tests pass.
- [x] Full regression tests pass after merging main.
- [x] Testing documentation is included.

## 14. Final Result

BONUS-12 implementation and regression testing
are complete.

Final regression result:

- 71 test files passed.
- 1,136 tests passed.
- Zero failed tests.

The feature is ready for code review, subject to
final production build verification and the
documented moderation limitation.
