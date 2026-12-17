#!/usr/bin/env bash
# Merges origin/$BASE (the pull request's base branch) into the checked-out branch and writes what happened to the
# `result` step output: `current` (the branch already had the base), `merged` (the branch moved, by a merge commit
# or a fast-forward) or `conflicts` (the merge is left in progress for the conflicts to be resolved, and the
# `conflicted` output lists the files, one per line). Also writes the commit the branch was at to `before`.
set -euo pipefail

echo "before=$(git rev-parse HEAD)" >>"$GITHUB_OUTPUT"

if git merge-base --is-ancestor "origin/$BASE" HEAD; then
  result=current
elif git merge --no-edit "origin/$BASE"; then
  result=merged
else
  # quotePath off, so a name with non-ASCII characters is listed as it is
  conflicted=$(git -c core.quotePath=false diff --name-only --diff-filter=U)
  if [ -z "$conflicted" ]; then
    echo "The merge failed for a reason other than conflicts" >&2
    exit 1
  fi
  result=conflicts
  printf 'conflicted<<CONFLICTED_END\n%s\nCONFLICTED_END\n' "$conflicted" >>"$GITHUB_OUTPUT"
fi

echo "Result: $result"
echo "result=$result" >>"$GITHUB_OUTPUT"
