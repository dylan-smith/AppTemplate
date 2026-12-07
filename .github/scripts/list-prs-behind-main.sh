#!/usr/bin/env bash
# Prints the open pull requests that are missing main's latest commit, as a JSON array of {number, branch}, and
# writes it to the `prs` step output. Only pull requests based on main from a branch in this repository count:
# a fork's branch can't be pushed to, and Dependabot rebases its own (see dependabot-rebase.yml).
# With PR_NUMBER set, only that pull request is looked at, and it is still skipped if it doesn't count.
# Needs a checkout with every branch fetched, and GH_TOKEN and GH_REPO.
set -euo pipefail

candidates=$(gh pr list --state open --base main --limit 200 \
  --json number,headRefName,isCrossRepository,author |
  jq -r --arg only "${PR_NUMBER:-}" \
    '.[] | select((.isCrossRepository | not) and .author.login != "app/dependabot"
                  and ($only == "" or .number == ($only | tonumber)))
         | [.number, .headRefName] | @tsv')

behind='[]'
while IFS=$'\t' read -r number branch; do
  [ -n "$number" ] || continue
  if ! git rev-parse -q --verify "origin/$branch" >/dev/null; then
    echo "PR #$number ($branch) has no branch to update" >&2
  elif git merge-base --is-ancestor origin/main "origin/$branch"; then
    echo "PR #$number ($branch) already has main" >&2
  else
    behind=$(jq -c --argjson number "$number" --arg branch "$branch" \
      '. + [{number: $number, branch: $branch}]' <<<"$behind")
  fi
done <<<"$candidates"

echo "$behind"
if [ -n "${GITHUB_OUTPUT:-}" ]; then
  echo "prs=$behind" >>"$GITHUB_OUTPUT"
fi
