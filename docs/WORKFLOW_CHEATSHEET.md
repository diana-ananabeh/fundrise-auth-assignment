# FundRise Workflow Cheat Sheet

**Golden rules:** 1 issue = 1 branch = 1 pull request. Never push to `main`. Pull `main` every morning. Commit on every day you work. Move your own card on the board.

## The daily loop

1. **Start fresh**
   ```
   git switch main
   git pull
   ```
2. **Take your issue.** Open it → *Development → Create a branch* (or `git switch -c feature/fr-16-back-campaign`). Drag your card to **In Progress**.
3. **Work and commit small.** Test in Swagger before you commit.
   ```
   git add .
   git commit -m "feat: add pledge checkout endpoint (#24)"
   git push -u origin feature/fr-16-back-campaign
   ```
4. **Open a pull request.** Title = issue title. Description: `Closes #24` (the real **issue number**, not the FR number), what changed, how to test. Drag your card to **In Review**.
5. **Review (a teammate).** GitHub doesn't run code, so run it yourself:
   copy the branch name from the PR → save or stash your own work → `git fetch` → `git switch <branch-name>` → run it and test in Swagger as each role.
   Then on GitHub: *Files changed* → click the blue **+** on a line to comment → *Review changes* → **Approve**. Finally `git switch main` and `git pull`.
6. **Merge (the author).** Click Merge, then *Delete branch*. Locally:
   ```
   git switch main
   git pull
   ```
   The card moves to **Done** by itself. If it doesn't, your `Closes #N` was wrong: close the issue by hand.

## Names

| What | Format | Example |
|---|---|---|
| Branch | `feature/fr-XX-short-name`, `fix/...`, `docs/...` | `feature/fr-16-back-campaign` |
| Commit | `type: what you did (#issue)` | `fix: block pledges on campaigns that are not Live (#24)` |
| Types | `feat` `fix` `refactor` `docs` `chore` | |
| PR title | same as the issue title | `FR-16 Back a campaign` |

## Before you push

- `git branch --show-current` shows YOUR branch, not `main`
- It builds and the endpoint works in Swagger, with the right role
- No secrets, no `bin/` `obj/` `node_modules/` in `git status`
- The commit shows YOUR avatar on GitHub (grey = wrong email)

## If something goes wrong

| Problem | Fix |
|---|---|
| Grey avatar on my commit | Wrong email. Run `git config --global user.email "your-github-email"`, then tell the leader |
| I committed on `main` (not pushed yet) | `git switch -c feature/my-branch` then `git switch main` then `git reset --hard origin/main` |
| `git push` rejected | `git pull`, fix conflicts if any, push again |
| Merge conflict | `git switch main` → `git pull` → `git switch my-branch` → `git merge main` → fix the files → `git add .` → `git commit` → `git push` |
| Undo my last commit, keep the code | `git reset --soft HEAD~1` |
| I committed a secret | **Tell the leader now.** The secret must be changed; deleting the file is not enough |
| EF migration conflict | `git pull main`, run `dotnet ef migrations remove`, add your migration again, and announce it in the group chat first |
| `Closes #N` didn't close the issue | Edit the PR description with the right number, or close the issue by hand |

## Rules that save us

- **Migrations:** announce in the group chat before you add one. One person at a time. Never edit someone else's.
- **Reviews:** within 24 hours. Never merge your own PR without an approval.
- **Secrets:** User Secrets only (`dotnet user-secrets set "Key" "value"`). Never in the code.
- **Stuck for 30 minutes?** Ask in the group chat.
