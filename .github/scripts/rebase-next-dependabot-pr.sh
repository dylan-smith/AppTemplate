#!/usr/bin/env bash
# Asks Dependabot to rebase the oldest open Dependabot PR that has auto-merge enabled and is behind main, unless
# one is already up to date and running its checks (it's on its way in, so the next one waits for it).
# Requires GH_TOKEN (a user's token: Dependabot ignores commands from github-actions[bot]) and GH_REPO.
#
# Whether a PR is behind comes from the compare API, not mergeStateStatus: GitHub works that out lazily, and right
# after a push to main it's UNKNOWN, so the run that the push starts would see nothing behind.
set -euo pipefail

if [ -z "${GH_TOKEN:-}" ]; then
  echo "::notice::The AUTOMERGE_TOKEN secret isn't set, so no rebase was requested"
  exit 0
fi

prs=$(gh pr list --app dependabot --state open \
  --json number,headRefOid,autoMergeRequest,createdAt,statusCheckRollup \
  --jq 'map(select(.autoMergeRequest != null)) | sort_by(.createdAt)')

# Each PR with the number of commits main has that its head doesn't
prs=$(echo "$prs" | jq -c '.[]' | while read -r pr; do
  head=$(echo "$pr" | jq -r '.headRefOid')
  behind=$(gh api "repos/$GH_REPO/compare/main...$head" --jq '.behind_by')
  echo "$pr" | jq -c --argjson behind "$behind" '. + {behind: $behind}'
done | jq -s '.')

# An up-to-date PR with checks still running is already on its way in; let it finish
in_flight=$(echo "$prs" | jq -r '
  map(select(.behind == 0
             and any(.statusCheckRollup[]; (.status // "COMPLETED") != "COMPLETED"
                                            or .state == "PENDING")))
  | first | .number // empty')
if [ -n "$in_flight" ]; then
  echo "PR #$in_flight is already running checks"
  exit 0
fi

next=$(echo "$prs" | jq -r 'map(select(.behind > 0)) | first | .number // empty')
if [ -z "$next" ]; then
  echo "No Dependabot PRs are behind main"
  exit 0
fi

echo "Requesting rebase of PR #$next"
gh pr comment "$next" --body "@dependabot rebase"
