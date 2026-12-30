# FundRise Team Handbook

Everything the team needs in one place. If something here is wrong or missing, fix it with a pull request.

## 1. Quick facts

| | |
|---|---|
| Repo | https://github.com/OmarSalah885/fundrise-04 |
| Board | FundRise Board (GitHub Projects, linked to the repo) |
| Team leader | Omar Salah (@OmarSalah885) |
| Instructor | @BayanAlhassoun |
| Weekly meeting | [Thursday 11AM -1PM ] |
| Group chat | [WhatsApp] |
| Target finish | Saturday, December 5, 2026 (our own target; replace it when the instructor announces the real deadline) |
| Tech | ASP.NET Core Web API (.NET 10), EF Core + Npgsql, PostgreSQL, JWT, Hangfire, PayPal sandbox, QuestPDF, ClosedXML, MailKit, Swagger |
| Architecture | 3 projects: Core, Infra, API (same as the lectures) |

## 2. How we work (the short version)

1. Every task is an issue. The title starts with its ID (`FR-16 Back a campaign`).
2. One issue means one branch, then one pull request (PR). Nobody pushes to `main`.
3. Every PR needs one teammate's review. The reviewer runs the code, leaves a comment, then approves.
4. We commit on every day we work. No big dump of code near the deadline.
5. You move your own board card: **In Progress** when you start, **In Review** when you open the PR. Merging with `Closes #N` moves it to Done.
6. Everyone commits from their own account, with their own GitHub email.
7. The instructor will ask each of us about our own code and a teammate's code. So we read each other's PRs for real.

See `WORKFLOW_CHEATSHEET.md` for the commands.

## 3. Slots, ownership and review ring

| Slot | Person | Owns |
|---|---|---|
| A. Leader | Omar | Foundation, Hangfire setup, refunds, final docs and integration |
| B. Identity | [Hayat Obeidat] | Accounts, login, profile, user admin, demo seed data |
| C. Campaigns | [Bayan-Ishtaiwi] | Categories, campaigns, tiers, the status workflow, public list |
| D. Payments | [Obieda Kanani] | Pledges, PayPal, receipts, admin dashboard |
| E. Social and jobs | [Diana-Ananabeh] | Follows, updates, notifications, email, scheduled jobs |

**Review ring.** The default reviewer of each person's PRs:

| Author | Default reviewer |
|---|---|
| A. Leader | E |
| B. Identity | A |
| C. Campaigns | B |
| D. Payments | C |
| E. Social and jobs | D |

Anyone else may also review. The FND-02 PR (entities) should be read by **everyone**, because the whole project builds on it. The ring means each of us learns another module well, which helps in the instructor's questions.

## 4. Tasks, dependencies and estimates

"Days" are focused working days of about 3 to 4 hours. They are estimates. We will adjust them after week one. Issue numbers follow the order the issues were created, so check the board if one looks wrong.

### A. Leader (about 11 days)

| # | Task | Days | Needs |
|---|---|---|---|
| 6 | FND-01 Solution structure and Swagger | 0.5 | nothing |
| 7 | FND-02 Entities, DbContext, first migration | 1.5 | FND-01 |
| 8 | FND-03 JWT, role policies, error handling | 1.5 | FND-02 |
| 9 | FND-04 Seed roles, admin, categories | 0.5 | FND-02 |
| 10 | FND-05 Stub services (notifications, email, refunds) | 0.5 | FND-02 |
| 37 | JOB-01 Hangfire setup, admin dashboard, manual triggers | 1.5 | FND-03 |
| 29 | FR-21 Refunds through PayPal | 2.5 | FR-17, JOB-01 |
| 30 | FR-22 Admin cancels a Live campaign | 1 | FR-21 |
| 41-43 | DOC-01 to 03 ERD, README, final QA | 1.5 | late |

### B. Identity (about 10 days)

| # | Task | Days | Needs |
|---|---|---|---|
| 11 | FR-01 Register, request Campaign Owner role | 1.5 | FND-03, FND-04 |
| 12 | FR-02 Login with JWT | 1 | FND-03 |
| 13 | FR-05 Profile and photo upload | 1.5 | FR-02 |
| 14 | FR-06 Admin user management | 1.5 | FR-02 |
| 40 | SEED-01 Demo seed data | 2 | FND-04 |
| 36 | FR-28 Reports (Excel and PDF) | 2.5 | FR-21 |

### C. Campaigns (about 10 days)

| # | Task | Days | Needs |
|---|---|---|---|
| 15 | FR-07 Category management | 1 | FND-03 |
| 16 | FR-08 Create and edit campaign | 1.5 | FR-07 |
| 17 | FR-09 Reward tiers | 1 | FR-08 |
| 18 | FR-10 Submit, approve, reject (status workflow) | 2 | FR-09, FND-05 |
| 19 | FR-11 Public list, search, filters, sorting | 2 | FR-08 |
| 20 | FR-12 Campaign details | 1 | FR-09 |
| 35 | FR-27 Owner dashboard | 1.5 | FR-17 |

### D. Payments (about 11.5 days)

| # | Task | Days | Needs |
|---|---|---|---|
| none | PayPal sandbox spike (accounts, create, capture, refund) | 1 | **start now** |
| 24 | FR-16 Back a campaign | 2.5 | FND-03, spike |
| 25 | FR-17 PayPal capture, mark pledge Paid | 3 | FR-16 |
| 27 | FR-19 Pledge rules | 0.5 | FR-16 |
| 26 | FR-18 My pledges and PDF receipt | 1.5 | FR-17 |
| 33 | FR-25 Admin KPI cards | 2 | SEED-01 |
| 34 | FR-26 Admin chart data | 1 | FR-25 |

### E. Social and jobs (about 10 days)

| # | Task | Days | Needs |
|---|---|---|---|
| 21 | FR-13 Follow and unfollow | 1 | FR-08 |
| 22 | FR-14 Post campaign updates | 1 | FR-10 |
| 23 | FR-15 Notify followers of updates | 1 | FR-14, FND-05 |
| 31 | FR-23 In-app notifications | 2 | FND-05 |
| 32 | FR-24 Email notifications | 1.5 | FR-23 |
| 28 | FR-20 Close ended campaigns | 2 | JOB-01, FR-10 |
| 38 | JOB-02 Ending-soon job | 1 | JOB-01, FR-23 |
| 39 | JOB-03 Clean up pending pledges | 0.5 | JOB-01, FR-16 |

**Nobody waits idle.** Until a dependency is merged, work against the seeded data or the FND-05 stubs. For example, Payments tests FR-16 with seeded Live campaigns until FR-10 is merged. Use the early days for spikes: PayPal (D), Mailtrap (E), QuestPDF and ClosedXML (B), and the status-transition rules written as a plain class with tests (C).

## 5. Timeline (2-week target)

| Day | Date | Goal |
|---|---|---|
| 1 | Nov 22 | Meeting, everyone's SETUP-01 PR merged, slots chosen |
| 3 | Nov 24 | **Foundation merged** (FND-01 to 05). Everyone can build features |
| 7 | Nov 28 | **Checkpoint 1:** register, login, create campaign, approve it, see it in the public list |
| 10 | Dec 1 | **Checkpoint 2:** the full payment journey works in Swagger, including refunds and the closing job |
| 12 | Dec 3 | Everything in sections 3 to 7 of the brief runs. Demo rehearsal #1 |
| 14 | Dec 5 | Bonus features, README, ERD, screenshots, final QA, freeze `main` |

If we miss a checkpoint, say so in the group chat the same day. Early warning is how we fix it without panic.

The core brief comes first. The bonus starts when the core works, except the two entity tasks (BONUS-01 and BONUS-06), which can be merged earlier.

## 6. Bonus plan (shared credit)

The brief says the extra credit goes to "whoever builds them". So we split both bonuses into pieces so **every member builds part of both**. Each person also has to be able to explain every piece, because the instructor asks about teammates' code.

### Audit log

| Piece | Owner | What |
|---|---|---|
| BONUS-01 & BONUS-02 | Obieda (`@obeida048`) | AuditLog entity, migration, `IAuditLogger` service, and logging identity & category changes |
| BONUS-03 & BONUS-04 | Bayan (`@bayan-ishtaiwi`) | Log campaign approve, reject, cancel, and PayPal refunds |
| BONUS-05 | Diana (`@diana-ananabeh`) | Admin endpoint: list the log with filters (user, action, date range) and pagination |
| BONUS-11 | Obieda (`@obeida048`) | Admin Audit Log frontend page (`/admin/audit-log`) |

### Comments and Q&A

| Piece | Owner | What |
|---|---|---|
| BONUS-06 & BONUS-07 | Hayat (`@hayatobeidat`) | Comment entity, migration, post/list top-level comments, and owner replies (`ParentId`) |
| BONUS-08 | Diana (`@diana-ananabeh`) | Hide a comment moderation endpoint (owner and admins only) |
| BONUS-09 | Omar (`@OmarSalah885`) | Notifications: new question to campaign owner and reply to question author |
| BONUS-12 & BONUS-13 | Hayat & Diana | Campaign Q&A frontend UI (`BONUS-12`) + owner reply & hide moderation actions (`BONUS-13`) |
| BONUS-10 | Omar (`@OmarSalah885`) | Swagger verification of both bonuses and README documentation |


**How we keep it fair:**
- Everyone has one audit piece and one comments piece. The leader's pieces are the entity work and the wrap-up.
- Pair programming is welcome. The partner is credited with a `Co-authored-by:` line in the commit message (see the cheat sheet).
- At the end, each person spends 2 minutes presenting their bonus pieces to the team, as practice for the demo.

## 7. Git and GitHub in detail

### One-time setup (every member)

```
git config --global user.name "Your Full Name"
git config --global user.email "the email on your GitHub account"
git clone https://github.com/OmarSalah885/fundrise-04.git
```

- Type the clone command exactly, with no `<` `>` brackets.
- If you keep your email private on GitHub, use the no-reply address shown at Settings → Emails.
- After your first push, open the commit on GitHub. Your avatar and username must appear. A grey icon means the email is wrong. Old commits stay grey, so fix it before you write real code.

### The daily loop

Follow `WORKFLOW_CHEATSHEET.md`. In short: pull `main`, branch from the issue, commit small, open a PR with `Closes #N`, get a review, merge, delete the branch, pull `main`.

### Pull request rules

- Title = the issue title. The description follows the template.
- Write `Closes #N` with the real issue number. Check the **Development** box in the PR sidebar to confirm the right issue is linked.
- Add a screenshot for UI changes.
- Never merge your own PR without a review. After approval, the author merges.

### Reviewing a PR (checklist)

1. Bring the PR's branch to your computer and run it. GitHub only shows the code; it does not run it.
   - Copy the branch name from the top of the PR ("... from `feature/fr-16-back-campaign`").
   - Commit or stash your own unfinished work first, or Git will refuse to switch.
   - Then run `git fetch` and `git switch feature/fr-16-back-campaign`. In Visual Studio: Git → Manage Branches → expand `remotes/origin` → right-click the branch → Checkout.
   - Run the project. If the PR added a migration, update your local database (`dotnet ef database update`). Your local database is only for testing, so you can drop and recreate it if it gets out of sync.
   - To leave your review: on the PR open **Files changed**, hover a line and click the blue **+** to comment. Then click **Review changes** → Approve → Submit.
   - Afterwards: `git switch main` and `git pull`.
2. Test the endpoint in Swagger **as each role** that should (and should not) have access.
3. Read the code. Ask yourself whether you could explain it to the instructor.
4. Check there are no secrets and no generated files (`bin/`, `obj/`).
5. Leave at least one real comment (a question, a suggestion, or "tested X, works"), then Approve.

### Commit messages

`type: what you did (#issue)`, where type is `feat`, `fix`, `refactor`, `docs` or `chore`. Examples:

- `feat: add pledge checkout endpoint (#24)`
- `fix: block pledges on campaigns that are not Live (#24)`
- `refactor: move reward tier checks to the service layer (#24)`

Pair programming credit, on the last line of the message:
`Co-authored-by: Partner Name <partner-github-email@example.com>`

## 8. Code conventions

These keep our code consistent and match the brief.

**Project structure (3 projects, same names and folders as the lectures):**
- `FundRise.Core` (no NuGet packages for EF or ASP.NET): `Entities`, `DTOs`, `Mappings` (extension methods like `course.ToDto()`), `Validators` (FluentValidation), `Exceptions` (`NotFoundException`, `ConflictException`, `InvalidFileException`), `Repository` (the `IXRepository` interfaces), `Service` (the `IXService` interfaces), `Storage` (`IImageService`, which takes a `Stream`, never an `IFormFile`).
- `FundRise.Infra`: `Data` (`AppDbContext`, `Configurations/` with one `IEntityTypeConfiguration<T>` per entity, migrations), `Repository` (implementations; each write method calls `SaveChangesAsync` itself), `Service` (implementations: the business and status rules live here), `Security`, `Storage`, and folders for PayPal, email and Hangfire jobs.
- `FundRise.API`: `Controllers` (thin: check the role, call a service, return the result), `Middleware` (`GlobalExceptionHandler`), `Program.cs`.
- References: Infra references Core. API references Core and Infra. Core references nothing.
- Repositories and services are registered with `AddScoped` in `Program.cs`.

**How we write code (taken from the lectures):**
- Async all the way: repository, service, controller. Repository and service methods end in `Async`; controller action names do not.
- GET endpoints: `AsNoTracking()` and `Select` straight into the response DTO. No queries inside loops. Count with `CountAsync` / `AnyAsync` in the database.
- Lists are paginated with `PagedResult<T>`: `OrderBy` first, then `Skip` and `Take`, and the page size is capped at 50 with `Math.Clamp`.
- DTOs are `record`s: one input DTO per action and one response DTO. We never return an entity from an endpoint. Mapping uses extension methods in `Core/Mappings`.
- Validation: one FluentValidation validator per input DTO, called in the service with `ValidateAndThrowAsync`.
- Errors: services throw `NotFoundException` (404) or `ConflictException` (409); validation gives 400. `GlobalExceptionHandler` turns them into responses, so there is no try/catch in controllers.
- Uniqueness: a unique index, and the repository catches `PostgresException` with `UniqueViolation` and throws `ConflictException`.
- Dates: always `DateTime.UtcNow`, never `DateTime.Now`.
- Auth: passwords hashed with BCrypt, roles as constants (`Roles.Admin`), typed `JwtSettings`, `Jwt:Key` in User Secrets. Middleware order: `UseStaticFiles`, `UseAuthentication`, `UseAuthorization`, `MapControllers`.
- Uploads (profile photos, cover images): follow Lecture 9 (`IImageService`, size and extension checks, store only the relative URL, delete an old file only after the database save succeeds). **Save under `wwwroot/uploads/...`, not `wwwroot/images/...`,** because `wwwroot/uploads/` is git-ignored. Demo images used by the seed data go in a different folder (for example `wwwroot/seed/`) so they are committed.

**Where the brief differs from the lecture example (we follow the brief):**
- The brief has a `Role` entity and `User.RoleId`. The lecture used a plain `Role` string on `User`.
- Money is `decimal(18,2)` in the brief. The lecture used `HasPrecision(10, 2)`.
- Seeding runs on startup. `UseSeeding` from Lecture 4 works for roles, the admin and the demo data.

**Rules from the brief:**
- Roles are enforced on the **API**, not only in the UI. Test each endpoint in Swagger as each role.
- Status changes happen only in the service layer, following the tables in section 5 of the brief. Invalid transition returns **400** with a clear message. The client never sets a status.
- Money is `decimal(18,2)`. Never `float` or `double`. All dates are UTC.
- `GatewayReference` is unique.
- Tier limit check and `ClaimedCount` increase happen in the **same transaction** that creates the Pending pledge.
- A pledge counts as Paid only after the API has confirmed the capture with PayPal.
- Status codes: 400 invalid input or transition, 401 not logged in, 403 wrong role or not your resource, 404 not found, 409 conflict (for example a full reward tier).

**Team habits:**
- DTOs for requests and responses. Don't return entities directly.
- Every endpoint appears in Swagger with a short summary.
- Services call `INotificationService` and `IRefundQueue`. Real INotificationService / IRefundQueue implementations are registered in SocialModule / HangfireExtensions.

## 8b. Registering services, roles and temporary dev endpoints

**Register your services in your own module file.** `API/Extensions/` has `IdentityModule`, `CampaignsModule`, `PaymentsModule`, `SocialModule` and `PlatformModule`. Add your `AddScoped<...>` lines in YOUR file only. `Program.cs` already calls all five, so nobody edits `Program.cs` for services, and we avoid merge conflicts.

**Protect endpoints with the policies** from `Core/Constants/Policies.cs`:

| Policy | Who | Use for |
|---|---|---|
| `Policies.AdminOnly` | Admin | approve, reject, cancel, users, categories |
| `Policies.OwnerOnly` | Campaign Owner | create and edit own campaigns, tiers, updates |
| `Policies.CanBack` | Backer or Campaign Owner | back and follow campaigns |
| `Policies.OwnerOrAdmin` | Campaign Owner or Admin | dashboards and report exports |

Policies only check the ROLE. "Is it YOUR campaign?" is checked in the service with `ICurrentUser`: compare `currentUser.Id` with the campaign's `OwnerId`, and throw `ForbiddenException` if they differ. Never take a user id from the URL or body for this.

**Errors:** services throw `BadRequestException` (400, invalid status change), `UnauthorizedException` (401), `ForbiddenException` (403), `NotFoundException` (404), `ConflictException` (409, full tier, duplicate email), `ExternalServiceException` (502, PayPal or SMTP failed). Controllers have no try/catch.

**Notifications and emails (FND-05 rule).**
- To tell a user that something happened, call `INotificationService` (`NotifyAsync`, `NotifyManyAsync` or `NotifyAdminsAsync`). Never write to the `Notification` table directly, and never call `IEmailSender` for events.
- The real `NotificationService` (Diana, FR-23 and FR-24) saves the in-app notification and sends the email inside. Adding email later changes one class, not every feature.
- Call it after the main change has been saved, so nobody is notified about something that failed to save.
- Do not change the method signatures without telling the team.
- Refunds work the same way: call `IRefundQueue.EnqueueCampaignRefundsAsync(campaignId)` after the campaign's new status has been saved.

**Authentication (FR-02):**
- Use `POST /api/Auth/login` with email and password to receive a JWT.
- Copy the returned token and paste it into Swagger Authorize.
- Invalid credentials and deactivated accounts return 401 Unauthorized.
- Invalid request data returns 400 Bad Request.
- Protected endpoints require a valid JWT and the appropriate role.
- `DevAuthController` was removed in FR-02.

**Temporary dev endpoints:**
- Removed in INT-03: `DevErrorsController` (`/api/dev/errors`), `DevRefundController` (`/api/dev/refunds`), and `PayPalTestController` (`/api/paypal-test`). 
Do not reintroduce development-only controllers without `[Authorize]` and an environment check.

## 9. Migrations (the most common conflict)

1. Before creating a migration, run `git pull` on `main` and merge it into your branch.
2. Announce in the group chat: "I'm adding a migration." Only one person at a time.
3. Never edit or delete someone else's migration.
4. If you hit a conflict in the migrations folder: pull `main`, run `dotnet ef migrations remove` (this removes your last migration), then add it again.
5. Migrations do not count toward contribution, so don't pad with them.

## 10. Secrets

Never commit a connection string, JWT key, SMTP password or PayPal Client ID and Secret.

```
cd src/FundRise.API
dotnet user-secrets init
dotnet user-secrets set "Jwt:Key" "your-long-random-key"
dotnet user-secrets set "PayPal:ClientId" "..."
dotnet user-secrets set "PayPal:ClientSecret" "..."
```

In Visual Studio you can also right-click the Api project → **Manage User Secrets**. The settings we need are listed in `appsettings.Example.json`.

If someone commits a secret by mistake: tell the leader immediately, change the secret, and tell the instructor. Deleting the file does not remove it from Git history.

## 11. Troubleshooting

| Problem | Fix |
|---|---|
| Grey avatar on a commit | Wrong git email. Fix `git config --global user.email`, then tell the leader. Old commits stay as they are |
| I committed on `main` locally (not pushed) | `git switch -c feature/my-branch`, then `git switch main`, then `git reset --hard origin/main`. Careful: `reset --hard` throws away uncommitted changes |
| I committed on `main` and pushed | Tell the leader. Do not force push |
| `git push` rejected | `git pull`, resolve any conflicts, push again |
| Merge conflict | `git switch main`, `git pull`, `git switch my-branch`, `git merge main`, edit the conflicted files (Visual Studio has a merge editor), `git add .`, `git commit`, `git push` |
| Undo my last commit but keep the code | `git reset --soft HEAD~1` |
| `Closes #N` didn't close the issue | Edit the PR description with the correct number, or close the issue by hand |
| Branch still shows after merging | `git fetch --prune` then `git branch -d my-branch` |
| Swagger returns 401 | Click **Authorize** and paste the token from the login endpoint |
| Can't clone: "file not found" | You typed the `< >` brackets. Remove them |
| I need someone's unmerged work | `git fetch` then `git switch their-branch-name` |

## 12. Definition of done (for every issue)

- [ ] Works locally and is visible in Swagger
- [ ] Roles enforced on the API and tested as each role
- [ ] Follows the status and money rules in section 8
- [ ] PR has `Closes #N`, a description, and was reviewed by a teammate
- [ ] No secrets, no generated files
- [ ] Card is in Done

## 13. Deliverables checklist (from the brief)

- [ ] Every feature in sections 3 to 7 runs from a fresh clone
- [ ] No secrets in the repo, and `appsettings.Example.json` exists
- [ ] Roles enforced on the API, tested in Swagger as each role
- [ ] Swagger documents every endpoint and has the JWT **Authorize** button
- [ ] Seed data loads on first run, with demo logins for each role
- [ ] `docs/erd.png`
- [ ] `README.md` with description, team and what each owned, setup steps, demo logins, 5+ screenshots in `docs/screenshots/`
- [ ] Original code, no copied projects
- [ ] Presentation and live demo (15 to 20 minutes), then questions
- [ ] `main` frozen before the deadline (the latest commit on `main` is graded)

## 14. The demo script

The journey the brief asks us to show:

1. An owner creates a campaign with reward tiers and submits it.
2. The admin approves it.
3. Two backers pay with their sandbox PayPal accounts. The progress bar moves.
4. The owner posts an update.
5. The admin triggers the closing job and the campaign becomes Successful (or Failed with refunds).

Each member presents their own part. After the demo the instructor asks every member about their own code and a teammate's code, and may ask for a small live change. Practise this at least twice before the deadline.

**AI tools rule from the brief:** you must be able to explain and change every line you submit.

## 15. Team rules

- Pull `main` every morning.
- Review a teammate's PR within 24 hours.
- If you're stuck for 30 minutes, ask in the group chat.
- If someone can't work for a few days, say so early so we can rebalance.
- If a member stops contributing, the leader tells the instructor by the end of that week, as the brief requires.
- Be kind in reviews. Comment on the code, not the person.
