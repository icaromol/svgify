# Backlog

Single source of truth for work items. Statuses, priority and size are defined in `.claude/skills/pm/SKILL.md`. Current iteration and log live in [status.md](status.md); decisions in [decisions.md](decisions.md).

Last synced with the code: (date). State which branch or PR `Review` refers to when it is not `main`.

IDs use a short prefix chosen on day one (`PRJ` below; replace it everywhere). IDs are permanent: never renumber or reuse one.

## Milestone v1

What the README describes. Ships when every `Must` is `Done`.

Progress: 0 of 0 `Must` done, 0 in review, 0 in progress, 0 ready, 0 blocked.

Statuses: `Idea`, `Ready`, `In progress`, `Review`, `Done`, `Blocked`, `Later`. Priority: `Must`, `Should`. Size: `S`, `M`, `L` (split an `L` before it becomes `Ready`).

### E1. Foundation

| ID | Item | Priority | Size | Status | Depends on |
| --- | --- | --- | --- | --- | --- |
| PRJ-001 | Scaffold, CI, hooks | Must | M | Idea | |

## Later (post-v1)

Not scheduled. Moving any of these into v1 needs the owner's yes.

| ID | Item | Type | Status |
| --- | --- | --- | --- |

Next free IDs: v1 `PRJ-002`, later `PRJ-100`.

---

## Item details

Only items that are `Ready` or `In progress` need full detail here. Others get it when groomed. Each detail block has the user story, acceptance criteria as checkboxes, size and dependencies.

### PRJ-001 — title

As a (role), I want (what) so that (why).

- [ ] Acceptance criterion, checkable by a command or a visible result.
