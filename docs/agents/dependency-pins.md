# Dependency pins

A **pin** is a direct reference to a package the app doesn't use itself, added only to keep out a version that other
packages ask for, usually one with a known vulnerability (`NU1903` fails the restore). A pin is temporary: once the
packages that bring the dependency in ask for a fixed version, it does nothing, and nobody remembers to delete it.
So every pin comes with a workflow that checks each night whether it is still needed, and opens a pull request
that deletes the pin and the workflow once it isn't.

This applies to whoever adds the pin. When Dependabot's security update adds one, as a bare `PackageReference`, add
the markers and the workflow in a pull request of your own.

## Before pinning

Run `dotnet nuget why <project file> <package>` to see what brings the package in. If updating one of those packages
gets the fixed version, update it and add no pin.

## Adding a NuGet pin

1. **Find the project.** Pin in the lowest project that resolves the package, so the projects that reference it get
   the pin through it. `dotnet nuget why` on each project shows which resolve it.
2. **Mark the pin.** Put the reference between marker comments that name the package exactly, and say in the first
   what asks for the vulnerable version:

   ```xml
   <!-- BEGIN Some.Package pin
        Not used directly. Other.Package 1.2.3 asks for 4.0.0, which has a known vulnerability
        (GHSA-xxxx-xxxx-xxxx). The check-some-package-pin workflow removes this block, and itself, once a
        patched version resolves without it. -->
   <PackageReference Include="Some.Package" Version="4.0.1" />
   <!-- END Some.Package pin -->
   ```

3. **Add the workflow**, `.github/workflows/check-<package>-pin.yml`, from the one below. Change the names, and set
   `PATCHED_VERSION` to the lowest version the advisory lists as fixed, which stays as it is when the pin is later
   updated.
4. **Check both ways.** `dotnet restore` passes with the pin, and fails with the marked block deleted.

```yaml
name: Check Some.Package Pin

# <What pins the package, and why.> Each night this checks whether the pin is still needed, and once it isn't,
# opens a pull request that deletes the pin and this workflow. See docs/agents/dependency-pins.md.
#
# Requires the AUTOMERGE_TOKEN Actions secret (Settings > Secrets > Actions), so that CI runs on the pull request
# and the push may delete a workflow file.

on:
  schedule:
    - cron: '0 5 * * *'
  workflow_dispatch:

permissions:
  contents: read

concurrency: check-some-package-pin

jobs:
  check-pin:
    name: Check Some.Package pin
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
        with:
          token: ${{ secrets.AUTOMERGE_TOKEN }}

      - name: Setup .NET
        uses: actions/setup-dotnet@v6
        with:
          dotnet-version: '10.0.x'

      - name: Remove the pin once nothing needs it
        env:
          GH_TOKEN: ${{ secrets.AUTOMERGE_TOKEN }}
          PACKAGE: Some.Package
          PATCHED_VERSION: '4.0.1'
          ADVISORY: https://github.com/advisories/GHSA-xxxx-xxxx-xxxx
          PROJECT: backend/AppTemplate.Api/AppTemplate.Api.csproj
          WORKFLOW_FILE: .github/workflows/check-some-package-pin.yml
        run: bash .github/scripts/check-nuget-pin.sh
```

`.github/scripts/check-nuget-pin.sh` does the work and is shared by every pin, so it stays when a workflow removes
itself. It deletes the marked block, restores, and removes the pin only when every project resolves the package at
`PATCHED_VERSION` or later with no advisory.

## Other package managers

The script only knows NuGet. A pin elsewhere, such as an npm `overrides` entry, gets the same nightly check: write
its script in the pull request that adds the pin.
