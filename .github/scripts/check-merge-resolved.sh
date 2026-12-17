#!/usr/bin/env bash
# Checks the merge of the base branch (BASE) that Claude was asked to finish, before it's pushed: the merge is
# committed, the branch has origin/$BASE and still has every commit it had before (BEFORE_SHA), and no conflict
# markers are left in the files that conflicted (listed in CONFLICTED_FILES, one per line).
set -euo pipefail

fail() {
  echo "::error::$1"
  exit 1
}

if git rev-parse -q --verify MERGE_HEAD >/dev/null; then
  fail "The merge wasn't committed"
fi
[ -z "$(git diff --name-only --diff-filter=U)" ] || fail "Some files are still unmerged"
git merge-base --is-ancestor "origin/$BASE" HEAD || fail "The branch doesn't have $BASE"
git merge-base --is-ancestor "$BEFORE_SHA" HEAD || fail "The branch lost commits it had before the merge"

while IFS= read -r file; do
  [ -n "$file" ] || continue
  # A file the resolution deleted has no markers to look for
  if git cat-file -e "HEAD:$file" 2>/dev/null && git grep -qE '^(<{7}|>{7})( |$)' HEAD -- "$file"; then
    fail "Conflict markers are left in $file"
  fi
done <<<"$CONFLICTED_FILES"

echo "The merge is resolved"
