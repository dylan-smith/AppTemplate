#!/usr/bin/env bash
# Checks whether a pinned NuGet package still needs its pin, and opens a pull request that removes the pin and the
# workflow that checks it once it doesn't. See docs/agents/dependency-pins.md.
#
# Run from the repo root, in a checkout that may push. Requires:
#   PACKAGE          the pinned package, as in the marker comments "BEGIN <package> pin" and "END <package> pin"
#   PATCHED_VERSION  the lowest version without the vulnerability
#   ADVISORY         the advisory's URL
#   PROJECT          the project file that holds the marked block
#   WORKFLOW_FILE    the workflow that runs this check, deleted along with the pin
#   GH_TOKEN         a user's token that may write workflows, so that CI runs on the pull request
set -euo pipefail

branch="remove-$(echo "$PACKAGE" | tr 'A-Z.' 'a-z-')-pin"
title="Remove the $PACKAGE pin, which is no longer needed"

sed -i "/BEGIN $PACKAGE pin/,/END $PACKAGE pin/d" "$PROJECT"
if grep -q "$PACKAGE" "$PROJECT"; then
  echo "::error::$PROJECT still names $PACKAGE after removing the marked block."
  exit 1
fi

# A vulnerable package is a warning, and warnings fail the restore, so let this one finish. The lists below must
# not restore again, or theirs fails the same way.
dotnet restore -p:TreatWarningsAsErrors=false

# Every project is checked, since each resolves the package for itself.
packages='[.projects[]?.frameworks[]? | (.topLevelPackages[]?, .transitivePackages[]?) | select(.id == $pkg)]'
advisories=$(dotnet list package --no-restore --vulnerable --include-transitive --format json |
  jq --arg pkg "$PACKAGE" "$packages | map(.vulnerabilities // [] | length) | add // 0")
lowest=$(dotnet list package --no-restore --include-transitive --format json |
  jq -r --arg pkg "$PACKAGE" "$packages | .[].resolvedVersion" | sort -V | head -n 1)

echo "Without the pin, $PACKAGE resolves to '${lowest:-nothing}' with $advisories advisories."

# Both must hold, so a night when the advisory feed comes back empty can't remove the pin.
if [ "$advisories" -ne 0 ] ||
  { [ -n "$lowest" ] && [ "$(printf '%s\n%s\n' "$PATCHED_VERSION" "$lowest" | sort -V | head -n 1)" != "$PATCHED_VERSION" ]; }; then
  echo "The pin is still needed."
  exit 0
fi

if [ -n "$(gh pr list --head "$branch" --state open --json number --jq '.[].number')" ]; then
  echo "The pull request that removes the pin is already open."
  exit 0
fi

# The restore that CI runs, where a vulnerable package fails.
dotnet restore

git rm --quiet "$WORKFLOW_FILE"
git add "$PROJECT"
git config user.name "github-actions[bot]"
git config user.email "41898282+github-actions[bot]@users.noreply.github.com"
git checkout -b "$branch"
git commit --quiet -m "$title"
git push --force origin "$branch"

body=$(mktemp)
cat > "$body" <<EOF
## Description

Removes the direct \`$PACKAGE\` reference from \`$PROJECT\`. Nothing here uses the package directly: the pin kept
out a version with a known vulnerability ($ADVISORY) that other packages ask for. Without the pin the package now
resolves to ${lowest:-nothing}, with no advisory, so the pin does nothing.

Also deletes \`$WORKFLOW_FILE\`, which opened this pull request and has no more to check.

## Related issue

None

## Large files

None

## App template

Not needed: each repo's own check removes its pin

## Type of change

- [x] Enhancement (improvement to existing functionality)
EOF

gh pr create --base main --head "$branch" --label dependencies --label backend --title "$title" --body-file "$body"
