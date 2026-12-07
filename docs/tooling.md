# Tooling and MCP servers

What Claude Code can reach from this project, what each connection is for and what is off limits. Record the date each row was checked.

## Project-level (committed)

| Server | Where it's declared | Used for | Guardrail |
| --- | --- | --- | --- |
| **Buffer** (`https://mcp.buffer.com/mcp`, HTTP) | `.mcp.json` | The `social-publisher` agent creates social posts as drafts and lists what is waiting for approval | `.claude/hooks/buffer-draft-only.mjs` blocks `create_post` and `edit_post` unless `saveToDraft` is true and the mode is not `shareNow` or `shareNext`. Nothing publishes without the owner approving it in Buffer |

Remove the row, `.mcp.json`, `.claude/settings.json` and the hook if the project has no marketing.

## Account-level (not in the repo)

These come from the owner's account and plugins, so another machine or contributor will not have them.

| Server | State | Used for | Notes |
| --- | --- | --- | --- |
| None recorded | Checked 2026-12-07 | - | Nothing from the owner's account is needed to build, test or deploy this project |

Creating or changing anything on a hosting provider needs the owner's go. Read-only checks are fine. Team and project ids are not recorded here: this file goes public with the repo.

## Rules for any MCP call

- No file name, user content or personal detail goes to an outside service.
- The maintainer's e-mail and hosting team identifiers stay out of repo files and out of external requests.
- Anything public or outward-facing (a post, a deploy, a domain purchase) waits for the owner's approval.
- Do not authenticate a server without a task that needs it.
