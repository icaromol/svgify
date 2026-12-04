# Quality standard

What a change has to meet before it merges. CI enforces most of it; the rest is review. [CONTRIBUTING.md](../CONTRIBUTING.md) covers the workflow, this file covers the bar. Fill in each section; delete what the project does not need.

## Language and style

- Language settings that make mistakes fail the build (strict mode, no implicit any).
- One tool for lint and format, run with warnings as errors so a warning fails CI.
- File naming convention.
- Comments: none unless the reason is not obvious from the code. Explain why, never what.

## Tests

| Layer | Tool | Required for |
| --- | --- | --- |
| Unit | | |
| End to end | | |

- A bug fix comes with a test that fails without the fix.
- Coverage thresholds apply only to the folders where a number means something. A project-wide number rewards testing easy code.
- A leftover `.only` (or the equivalent) fails the run in CI.

## Accessibility

Target level, how it is checked automatically, and what is checked by hand.

## Performance

Budgets, how they are measured in CI, and what happens when one is exceeded. A budget sits just above the measured size, so growth is a decision, not drift. Raising a budget is the owner's decision and gets logged.

## Supported platforms

| Where | What runs |
| --- | --- |
| Every PR | |
| `main` | |
| By hand, before a release | |

## Errors and user messages

- Every failure a user can cause or hit ends in a visible message that says what happened and what to do next.
- No stack traces, error codes or internal names in a message.
- Errors are not swallowed: catch where you can act, otherwise let them propagate. An empty `catch` is a bug.

## Definition of Done

A change is done when:

1. The project's checks pass locally.
2. New behavior has tests; a bug fix has a regression test.
3. No new dependency without an accepted issue. A new dependency has an allowed license, no known high-severity advisory, and a reason to exist.
4. The README and `docs/` are updated if behavior, setup or a public promise changed.
5. The PR title follows Conventional Commits and the PR does one thing.

## Conventions

- **Branches:** `type/short-description`, using the Conventional Commits type.
- **Commits:** anything inside a branch. The history on `main` is the PR titles.
- **PR title:** [Conventional Commits](https://www.conventionalcommits.org/), `type: description`, imperative, lowercase, no period. It becomes the squash commit and the changelog line.
- **Merging:** squash merge only. Never edit `CHANGELOG.md` or the version by hand; release-please does it from the titles.
- **Dependencies:** a frozen lockfile in CI. New versions younger than 7 days are refused where the package manager supports it. No dependency runs install scripts unless someone reviewed it.

## CI

| Job | Runs on | What it does |
| --- | --- | --- |
| Verify | Every PR and `main` | |

Workflows have read-only permissions, pin every action to a full commit SHA and do not persist credentials. `.github/workflows/security.yml` runs zizmor on any PR that touches a workflow.

## Project layout

A short tree of the folders and the one-line purpose of each. Keep it current: this is the first thing a new session reads.
