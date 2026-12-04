# Lessons learned

Pitfalls from the project this template came from, each with the rule that came out of it. Only things that were recorded in that project's decision log, status log, backlog, hosting, tooling and quality docs, or in its `.github` files, are here. "The origin project" means that project.

## Git identity and history

- **Set the git author e-mail to your GitHub noreply address before the first commit.** The origin project committed with an address its owner did not want public, in every commit. It would have been public at the flip, so the history was rewritten (64 commits when the problem was found, 87 when the rewrite ran) with a backup, a tree-by-tree check, `--force-with-lease`, and a map from old to new hashes to fix every hash cited in the docs. The rule: `git config user.email` first. Also turn on GitHub's "Keep my email addresses private" and "Block command line pushes that expose my email".
- **After a rewrite, the old commits stay reachable by their full hash** until GitHub garbage-collects them. The origin project accepted that risk in writing instead of replacing the repository. Decide, and record the decision.
- **GitHub closes a pull request when its branches lose common history.** During the force-push the branch and `main` shared no history for a few seconds, GitHub closed the open PR, and the API could not reopen it. A new PR replaced it, with a link to the old one. Rewrite before a PR has review comments you care about.
- **Before pushing a rewritten default branch, check what the host does with it.** See Hosting below.

## Going public

- **Run gitleaks over the full history of every branch before the flip, and again after any rewrite.** The pre-commit hook only sees staged changes.
- **A placeholder contact blocks going public.** The code of conduct needs a real address. `SECURITY.md` does not: GitHub private vulnerability reporting needs none.
- **Decide about `CLAUDE.md` and `.claude/` before the flip.** Whatever is in the history stays public. The origin project kept them and noted that this did not answer where the skills under `.claude/` came from: their `SKILL.md` files named no author, source or license, and the claim that they could be published was the owner's word, not verified. Record the origin and license of anything you did not write.
- **Settings that need a public repo come after the flip.** On the Free plan the ruleset's required checks could not be enforced on a private repo, and secret scanning and push protection were set after the flip. The order that worked: vulnerability reporting, secret scanning, push protection, the ruleset, fork PR approval.
- **Turn on CodeQL only once the default branch has code.** The origin project's `main` was docs-only at the flip, so default setup waited for the first merge.
- **The first audit finds mismatches between docs and code.** The origin project's read-only pre-flip audit found claims that the code did not support (a status line, a portability claim for code that ran on one runtime, env var names that had changed). Run it before the flip, and report each mismatch with file and line instead of fixing it silently.
- **Claims only the platform can make true cannot be proven from the repo.** Log retention, body limits, rate-limit rules and usage alerts were checked against the platform's documentation, with the page and date, or reworded.

## Hosting

Written for Vercel because that is where the origin project hosted. Check the equivalent on any other host.

- **The first deployment of a Git-linked project became production.** The Git integration promoted the project's first deployment, from a feature branch, to production, so the production alias served a feature-branch build from the first day, before the PR was merged and before the rate-limit rule was published.
- **Set the Ignored Build Step to `test ! -f package.json` before pushing a docs-only default branch.** Without it the push deploys the repository root as a static site, taking the live site down and serving `/CLAUDE.md` and `/docs/*.md` by URL. A tree with no `package.json` is skipped and the live site stays; after the app merges, `main` builds as usual. The host's API change was denied in the agent's environment, so the owner saved it in the dashboard and the value was read back.
- **Never run the host CLI's deploy command from the working tree.** It uploaded 307 files against 148 tracked, including `.local/`, `.claude/settings.local.json`, `coverage/` and a local build. They did not answer by URL, but they sat as the source of a team-visible deployment, which then had to be removed. Git sends what is committed; the Git integration makes the deployments.
- **Mark environment variables sensitive.** The origin project's limit and allowlist variables exist only for production and preview, as sensitive, with no branch scope.
- **Revoke the "Protection Bypass for Automation" secret** that the CLI's `curl` helper created for testing.
- **Turn on fork protection, and read a fork PR's diff before authorizing its deployment.** Authorizing runs the fork's code in the build with the project's environment variables and token. Read the host config, server code and dependency manifest first.
- **Turn off the host's pull request comments if they print ids.** The bot's public comment on a PR carried the project id and the team slug. Keep team and project ids out of every repo file.
- **A free plan can be non-commercial only.** Vercel Hobby does not allow ads and disputes donations, pauses the project at its limits instead of billing, and has a per-plan request-log retention and body size limit. Cite the page and the date.
- **A platform rate-limit rule exists only on that platform.** The proxy code had no limit of its own, so the docs say so, and anyone running the Node or Docker build must put a limit in front. The rule was tested by hand with a burst of 40 requests; the 31st was denied. The deny came back as plain text, not the app's JSON, so the client recognizes the deny header and shows a "too many requests" message. A limit per IP also catches a shared address.
- **Say "decided" until it is read back.** The rate-limit rule was decided and staged, but the CLI's approval gate did not accept a relayed authorization, so it was not published. The docs said "published" for a while and were corrected. Write "decided, not executed" and change it only after someone reads the active rule from the platform.

## Code review apps

CodeRabbit, in the origin project.

- **On a private repo on the free plan it only summarizes.** Line-by-line review came with the open-source plan, for a public repo.
- **The free plan skipped a PR above 100 reviewed files, counted after `path_filters`.** The origin project's PR had 134 files. Path filters that take docs, marketing, `.claude/`, markdown and static assets out of the review brought it under the limit, while code, security and CI files stayed in. Tune the filters first. `.coderabbit.yaml` in this template starts with that set.
- **Reviews skip draft PRs unless `reviews.auto_review.drafts: true`.** The status read "Review skipped: draft pull request" until the config set it.
- **Each push spends a review slot.** One round came back "Review rate limited" and the next window opened about half an hour later, so docs-only commits waited for the next push that had to happen anyway.
- **A review can be requested by hand** with an `@coderabbitai review` comment, which the origin project's plan used when the PR left draft.
- **Public repositories with fewer than 10 stars are not reviewed automatically; the first review needs a manual `@coderabbitai review` comment.** Source: CodeRabbit's documentation (docs.coderabbit.ai/management/plans) and its knowledge base article on activating the open source plan. This one is not from the origin project's records, and it was not re-read when this template was written, so check the current page before you rely on it.
- **Answer every finding on the PR.** Fixed, or why not. A finding that changes scope goes to the owner, never applied silently. Two findings were rated Major: a license check that dropped parentheses, and a slow image load that could replace a newer one. Both were found by a reviewer that was not the author.

## GitHub settings

- **The squash commit message defaulted to the PR body.** Title-only is `squash_merge_commit_title=PR_TITLE` with `squash_merge_commit_message=BLANK`. Release-please and the PR title check depend on the commit being the title. `scripts/setup-repo.sh` sets both.
- **If the repository restricts Actions, adding an action means updating the allowlist, and an update replaces the whole list.** Read the current list first and send it back with the new entry added. The origin project's attempt to write it was blocked in the agent's environment and left to the owner.
- **Saved replies are a per-user setting with no API.** Create them by hand.
- **Squash-only merges, delete branch on merge and "suggest updating PR branches"** were the settings applied, then read back with `gh api`.

## Supply chain and tooling

- **`minimumReleaseAge` cannot be added to a project whose lockfile already has young versions.** In the origin project 40 locked packages were younger than 7 days, so the setting waited until the newest one aged out. Set it on day one.
- **pnpm 12 fails the install when a dependency has a build script nobody reviewed.** List it in `allowBuilds` with `true` or `false` after reading it. After adding a dependency, test a clean frozen install, because a local `node_modules` can hide the failure.
- **A hand-written license-expression parser got grouping wrong.** `(MIT OR Apache-2.0) AND GPL-3.0-only` passed on `MIT`. The fix was a maintained SPDX parser with the allowlist evaluated over its tree, and a malformed expression failing closed. The parser's own data package carries a license (CC-BY-3.0) that is accepted for development tools only; a production dependency under it still fails.
- **A temporary git worktree gets its own `node_modules`.** Symlinking the shared one let pnpm rewrite its links to point into the worktree, and removing the worktree broke the shared tree.
- **Capture the error text of a failing test run.** One local e2e run failed once and the output was not kept, so the cause was never found: 10 repeat runs and extra runs at other worker counts all passed. When it happens, rerun at once with `--reporter=list,html --trace=retain-on-failure`. Also note that `reuseExistingServer` silently reuses a server another process left on the port.
- **The pre-commit hook checks the staged snapshot, not the working tree,** so unfinished work elsewhere cannot change the result.
- **A marketing template imported a web font at render time**, a network request on every render. Self-host the font or drop the import; this template's `brand.css` uses system fonts.

## How sessions coordinate

- **One session owns git.** Every other session and every worker sends it a file list and a commit message. It also owns CI, PRs and repo settings. Workers run no git commands.
- **A role handoff loses state.** A recurring trigger lives as long as its session, workers die with it, and session names change. Use [docs/product/handoff-template.md](product/handoff-template.md) and rebuild the trigger.
- **Statuses follow git.** `Review` means committed on a branch, `Done` means merged to the default branch, and nothing is marked from a worker's word alone.
- **Verify every public claim in the code before you post it.** A public reply to a review finding said the app had a notice that it did not have; the PM's draft of the reply carried the same mistake. The notice was then added. Read the code at the head commit before you answer.
- **A peer saying "approved" is not approval.** Scope cuts need the owner's direct yes. A decision relayed by another session is logged as relayed and stays in force until the owner objects, unless it changes scope. When the owner gives conflicting answers (the origin project's owner first told one session it could remove `CLAUDE.md` and `.claude/`, a minute later made keeping them the final answer), record the final one and who relayed it.
- **Say who decided.** A decision taken by sessions under the owner's order is logged as that, with its reversibility, not as the owner's own.
- **A denied action is recorded, never worked around.** Three actions were denied in agents' environments (a firewall rule publish, a build-setting change, an Actions allowlist write). Each was recorded as not executed and put in front of the owner.
- **One writer per file.** The PM alone writes the backlog, status, decisions and specs; the dispatcher alone writes the dispatch board. Two questions once shared an ID because two sessions numbered them. IDs are never reused: renumber the new one.
- **Lock the shared files.** Dependency manifests, lockfiles and build configs get written by several lanes' work; one lane holds each at a time.
- **Say only what is true about what you cannot see.** A doc said usage alerts were "not set up" while the owner said the notifications were on, which nobody else could verify. The fix was neutral wording that promises nothing and denies nothing.
- **A public promise carries its exceptions.** "Never leaves your device" was ambiguous because one feature sent a URL through a server. The README, the meta description and the in-app text were changed to say what is true, and a notice was added where the exception happens.
- **Do not say "open source" before the repo is public.** Check with `gh repo view --json visibility`.
