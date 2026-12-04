#!/usr/bin/env bash
# Applies the GitHub repository settings this template expects, through `gh api`.
#
#   scripts/setup-repo.sh OWNER/REPO [--check NAME]... [--branch NAME] [--apply]
#
# Dry run is the default: it prints every call it would make and changes nothing.
# Pass --apply to make the calls. Each step reports OK, WARN or FAIL; a failed step does
# not stop the others, and the exit code is 1 if any step failed.
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: scripts/setup-repo.sh OWNER/REPO [options]

Options:
  --check NAME   Name of a status check the ruleset requires. Repeat for several.
                 Must match the job or check name exactly (for example "Verify").
  --branch NAME  Default branch the ruleset protects. Default: the repository's default branch.
  --apply        Make the changes. Without it the script only prints what it would do.
  --dry-run      Print only (this is the default; accepted for clarity).
  -h, --help     Show this help.

Needs: gh (logged in, with admin rights on the repo) and jq.
Run it from the repository root: it reads .github/labels.json.
EOF
}

repo=""
branch=""
apply=0
dry_flag=0
checks=()

while [ $# -gt 0 ]; do
  case "$1" in
    --apply) apply=1 ;;
    --dry-run) dry_flag=1 ;;
    --check)
      [ $# -ge 2 ] || { echo "--check needs a value" >&2; exit 2; }
      checks+=("$2")
      shift
      ;;
    --branch)
      [ $# -ge 2 ] || { echo "--branch needs a value" >&2; exit 2; }
      branch="$2"
      shift
      ;;
    -h | --help) usage; exit 0 ;;
    -*) echo "Unknown option: $1" >&2; usage >&2; exit 2 ;;
    *)
      [ -z "$repo" ] || { echo "Only one OWNER/REPO is accepted" >&2; exit 2; }
      repo="$1"
      ;;
  esac
  shift
done

if [ "$apply" -eq 1 ] && [ "$dry_flag" -eq 1 ]; then
  echo "--apply and --dry-run cannot be used together" >&2
  exit 2
fi
case "$repo" in
  */*) ;;
  *) echo "First argument must be OWNER/REPO" >&2; usage >&2; exit 2 ;;
esac

labels_file=".github/labels.json"
command -v jq >/dev/null 2>&1 || { echo "jq is required" >&2; exit 2; }
[ -f "$labels_file" ] || { echo "$labels_file not found. Run this from the repository root." >&2; exit 2; }
jq -e 'type == "array"' "$labels_file" >/dev/null || { echo "$labels_file is not a JSON array" >&2; exit 2; }

if [ "$apply" -eq 1 ]; then
  command -v gh >/dev/null 2>&1 || { echo "gh is required" >&2; exit 2; }
  gh auth status >/dev/null 2>&1 || { echo "gh is not logged in (run: gh auth login)" >&2; exit 2; }
  mode="APPLY"
else
  mode="DRY RUN (nothing is changed; pass --apply to apply)"
fi

echo "Repository: $repo"
echo "Mode:       $mode"
cat <<'EOF'

Warnings before you apply:
  - On the GitHub Free plan, rulesets, secret scanning and push protection need a PUBLIC
    repository. On a private repo those steps fail with 403 or 422. Apply the rest now and
    run this script again after the repository is public.
  - The ruleset has no bypass. Once it is active, nobody pushes to the default branch
    directly, you included: every change goes through a pull request with the required checks.
  - Required check names must match what the workflows report, and a check must have run
    at least once to be selectable. Pass them with --check "Name".
  - Code scanning (CodeQL) is not set here: turn it on only after the default branch has code.
  - If the repository restricts which Actions may run, the allowlist is not touched. Adding an
    action means updating that list, and an update replaces the whole list.
  - Saved replies are a per-user GitHub setting with no API. Create them by hand.

EOF

failed=0

# run DESCRIPTION CMD... : print the command, and in apply mode run it.
run() {
  local desc="$1"
  shift
  echo "-- $desc"
  printf '  '
  printf ' %q' "$@"
  printf '\n'
  if [ "$apply" -eq 0 ]; then
    return 0
  fi
  if "$@" >/dev/null 2>"${tmp_err:-/dev/null}"; then
    echo "   OK"
  else
    echo "   FAIL: $(tr '\n' ' ' <"$tmp_err" | cut -c1-300)"
    failed=1
  fi
}

tmp_err="$(mktemp)"
tmp_body="$(mktemp)"
trap 'rm -f "$tmp_err" "$tmp_body"' EXIT

if [ -z "$branch" ]; then
  if [ "$apply" -eq 1 ]; then
    branch="$(gh api "repos/$repo" --jq .default_branch)"
  else
    branch="(the repository's default branch)"
  fi
fi

# 1. Merge settings: squash only, the PR title becomes the commit, delete merged branches.
run "Merge settings: squash only, PR title as the squash commit, delete branch on merge, allow update branch" \
  gh api -X PATCH "repos/$repo" \
  -F allow_squash_merge=true \
  -F allow_merge_commit=false \
  -F allow_rebase_merge=false \
  -f squash_merge_commit_title=PR_TITLE \
  -f squash_merge_commit_message=BLANK \
  -F delete_branch_on_merge=true \
  -F allow_update_branch=true

# 2. Labels from .github/labels.json (create, or update when the label exists).
echo "-- Labels from $labels_file ($(jq length "$labels_file") labels)"
while IFS= read -r label; do
  name="$(jq -r .name <<<"$label")"
  color="$(jq -r .color <<<"$label")"
  description="$(jq -r '.description // ""' <<<"$label")"
  encoded="$(jq -rn --arg n "$name" '$n|@uri')"
  echo "   label: $name (#$color)"
  if [ "$apply" -eq 0 ]; then
    echo "     gh api -X POST repos/$repo/labels -f name='$name' -f color=$color -f description='$description'  (PATCH repos/$repo/labels/$encoded if it exists)"
  fi
  if [ "$apply" -eq 1 ]; then
    if gh api -X POST "repos/$repo/labels" -f name="$name" -f color="$color" -f description="$description" >/dev/null 2>"$tmp_err"; then
      echo "     created"
    elif gh api -X PATCH "repos/$repo/labels/$encoded" -f new_name="$name" -f color="$color" -f description="$description" >/dev/null 2>"$tmp_err"; then
      echo "     updated"
    else
      echo "     FAIL: $(tr '\n' ' ' <"$tmp_err" | cut -c1-300)"
      failed=1
    fi
  fi
done < <(jq -c '.[]' "$labels_file")

# 3. Security features.
run "Private vulnerability reporting" \
  gh api -X PUT "repos/$repo/private-vulnerability-reporting"
run "Dependency alerts (needed by Dependabot security updates)" \
  gh api -X PUT "repos/$repo/vulnerability-alerts"
run "Dependabot security updates" \
  gh api -X PUT "repos/$repo/automated-security-fixes"
run "Secret scanning and push protection (public repo on the Free plan)" \
  gh api -X PATCH "repos/$repo" \
  -f 'security_and_analysis[secret_scanning][status]=enabled' \
  -f 'security_and_analysis[secret_scanning_push_protection][status]=enabled'

# 4. Workflows from forks need approval from every external contributor.
run "Fork pull request workflows: approval required for all external contributors" \
  gh api -X PUT "repos/$repo/actions/permissions/fork-pr-contributor-approval" \
  -f approval_policy=all_external_contributors

# 5. Ruleset on the default branch (public repo on the Free plan).
ruleset_name="Protect default branch"
jq -n --arg name "$ruleset_name" --argjson checks "$(printf '%s\n' "${checks[@]:-}" | jq -R . | jq -s 'map(select(. != ""))')" '
  {
    name: $name,
    target: "branch",
    enforcement: "active",
    bypass_actors: [],
    conditions: { ref_name: { include: ["~DEFAULT_BRANCH"], exclude: [] } },
    rules: (
      [
        { type: "deletion" },
        { type: "non_fast_forward" },
        { type: "required_linear_history" },
        {
          type: "pull_request",
          parameters: {
            required_approving_review_count: 0,
            dismiss_stale_reviews_on_push: false,
            require_code_owner_review: false,
            require_last_push_approval: false,
            required_review_thread_resolution: false
          }
        }
      ]
      + (
        if ($checks | length) > 0 then
          [{
            type: "required_status_checks",
            parameters: {
              strict_required_status_checks_policy: false,
              required_status_checks: ($checks | map({ context: . }))
            }
          }]
        else [] end
      )
    )
  }' >"$tmp_body"

if [ "${#checks[@]}" -eq 0 ]; then
  echo "-- NOTE: no --check given, so the ruleset will not require any status check."
fi
echo "-- Ruleset \"$ruleset_name\" on $branch: no deletion, no force push, linear history, pull request required"
echo "   payload:"
sed 's/^/     /' "$tmp_body"
if [ "$apply" -eq 1 ]; then
  existing="$(gh api "repos/$repo/rulesets" --jq ".[] | select(.name == \"$ruleset_name\") | .id" 2>"$tmp_err" || true)"
  if [ -n "$existing" ]; then
    method="PUT"
    endpoint="repos/$repo/rulesets/$existing"
  else
    method="POST"
    endpoint="repos/$repo/rulesets"
  fi
  if gh api -X "$method" "$endpoint" --input "$tmp_body" >/dev/null 2>"$tmp_err"; then
    echo "   OK ($method)"
  else
    echo "   FAIL: $(tr '\n' ' ' <"$tmp_err" | cut -c1-300)"
    failed=1
  fi
else
  echo "   would create the ruleset, or update it if one with this name exists"
fi

echo
if [ "$apply" -eq 0 ]; then
  echo "Dry run finished. Nothing was changed."
elif [ "$failed" -eq 0 ]; then
  echo "Done. Read the settings back in the repository's Settings pages before you rely on them."
else
  echo "Finished with failures. Read the FAIL lines above; on a private Free-plan repo several are expected." >&2
  exit 1
fi
