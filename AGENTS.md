# AGENTS.md

Instructions for AI coding agents (Claude Code, GitHub Copilot, Codex, etc.) working in this repository.
See [README.md](README.md) for full setup, deployment and Azure details.

## Project overview

AppTemplate is a new app built from a starter template. So far it only keeps each user's list of projects.

- `backend/AppTemplate.Api`: ASP.NET Core Web API (.NET 10) with EF Core, SQL Server and controllers.
  OpenAPI is served at `/openapi/v1.json` and Scalar at `/scalar` in every environment.
- `backend/AppTemplate.Database`: DbUp console app that runs the SQL migrations in `Scripts/`.
- `backend/AppTemplate.Api.Tests`: xUnit backend tests.
- `frontend`: React 19 + TypeScript + Material UI (Vite). Vitest tests are in `src`, beside the code
  they cover, and Playwright E2E tests are in `e2e`.
- `infra`: Bicep templates for Azure (App Service, Azure SQL, Storage static website,
  monitoring). `preview.bicep` is a pull request's preview environment, and `preview-shared.bicep`
  the plan and SQL server every preview shares (deployed from the PR's base branch).
- `.github/workflows/ci.yml`: build, test, CodeQL, E2E, PR what-if preview, PR file-size report, deploy each
  PR based on `main` to a preview environment, and deploy to production on `main`. `preview-cleanup.yml`
  deletes a PR's preview when it closes.

## Validation commands

Run the checks for every area you change. These match CI.

Run each check command unpiped, so that its exit code is the check's own. Through `| tail` or `| grep` a failed check
exits with the pipe's code and looks like a pass. To keep the output short, send it to a file and read the end of it.

Backend (from repo root; `dotnet test` needs Docker running, for the SQL Server tests' container):

```bash
dotnet restore
dotnet build --no-restore
dotnet format AppTemplate.slnx --verify-no-changes --no-restore
dotnet test --no-build
```

Frontend (from `frontend/`):

```bash
npm ci
npx tsc -b
npx vite build
npx eslint . --max-warnings 0
npx prettier --check .
npx knip
npm test
```

E2E (from `frontend/`; Playwright starts the backend and frontend itself):

```bash
npx playwright install chromium --with-deps   # first time only
npm run test:e2e
```

In a git worktree, give the E2E run its own ports (`E2E_API_PORT`, `E2E_WEB_PORT`), so it can run beside another
checkout's. See `docs/agents/parallel-work.md`.

File sizes (from repo root, before pushing; it reports and never fails, see "Conventions"):

```bash
node .github/scripts/file-sizes.cjs
```

## Running locally

- Backend: `cd backend/AppTemplate.Api && dotnet run` runs at `http://localhost:5269`. Development
  uses an in-memory database by default (`UseInMemoryDatabase` in `appsettings.Development.json`).
- Frontend: `cd frontend && npm run dev` runs at `http://localhost:5173`. Set `VITE_API_BASE_URL`
  if the API is elsewhere.
- Dev container: `.devcontainer/` runs the app next to a SQL Server container, and the API uses
  SQL by default there. See the README's "Dev Container" section.

## Conventions

- Keep changes minimal and scoped to the requested task. Don't edit unrelated files for style.
- Reuse existing patterns and naming in nearby files, and match the surrounding comment density.
- Avoid new dependencies unless they're needed.
- A pin, a direct reference to a package only other packages use, added to keep out a vulnerable version, comes with
  a nightly workflow that removes it once it isn't needed. See `docs/agents/dependency-pins.md`.
- Write scripts and long text to files and pass them by path, never through shell quoting: no `node -e`, `python -c`
  or heredoc for a script longer than one line, and `--body-file` or `-F` for issue, PR and commit text longer than a
  line or two.
- Keep logic in the backend where possible, and limit the frontend to UI and rendering. Validation, business rules,
  naming rules and generating files belong in the API.
- Give API requests and responses typed values: a number is a JSON number, a date is `YYYY-MM-DD` and a fixed set
  of choices is an enum, not text for the API to parse. The frontend turns what the user typed into those values, and
  that is the only check it makes.
- Send the values of one item together, as one record in one list, never as parallel lists that must stay the same
  length.
- How a value is shown is rendering, so it's the frontend's: rounding, number formatting, and labels made from data
  the API already returns. The API returns values unrounded and unformatted.
- Validate contract first: put each rule in the contract when the contract can express it easily, and in a validator
  only when it can't. A request may have both, but each rule has one home, never both. A message the API writes is in
  its own wording ("Project name is required.") and keyed by the field's JSON name (`name`), with its path when it is
  nested.
  - The contract holds the value's type (see above) and a validation attribute on the request for each single-field
    rule, such as required, length and range, each with an `ErrorMessage`
    (`backend/AppTemplate.Api/Contracts/ProjectRequest.cs`). The OpenAPI document shows them, and they are checked
    before the controller runs. A required number, date or enum must be nullable with `[Required]`, or a missing one
    is read as its default.
  - A validator class beside the entity holds the rules the contract can't express easily: those that span fields,
    need the database or a file, or apply to a converted value (a length in metres, trimmed text). Its `Validate`
    method returns the checked values ready to store, or null after adding a message for every problem it checks, and
    the controller then returns `ValidationProblem(ModelState)`. Anything a rule needs from the database is passed in.
  - The contract's rules are checked first, so the validator runs only when they pass, and its messages can arrive in
    a second response once the first is fixed.
  - A value that doesn't parse as its declared type is answered by the framework's 400 as it is, in the binder's own
    wording. That is no rule for a validator: never suppress that response or re-word its messages.
- Formatting is enforced: `.editorconfig` + `dotnet format` for C#, Prettier + ESLint for the
  frontend. Line endings are LF.
- Warnings fail the build. The backend uses `AnalysisLevel` `latest-recommended` with
  `TreatWarningsAsErrors` (`backend/Directory.Build.props`). Frontend ESLint uses type-checked
  typescript-eslint rules plus the jsx-a11y, Vitest, Testing Library and Playwright plugins, with
  `--max-warnings 0`.
- Add or update tests for new or changed behavior, each at the lowest layer that can show it, and no test that
  repeats another. `docs/agents/testing.md` says which layer a test belongs in.
- Keep files and classes small, each with one concern, by refactoring as you go and not when a reviewer asks.
  - Split a file in the change that adds a second concern to it, or that takes a source file past 400 lines or a test
    file past 600. These are when to split, not sizes to fill: most files should be well under them.
  - Cut by concern, not by line count, so each piece has one reason to change and a name that says what it is. Split
    a file's tests along the same lines.
  - A file already over its threshold shouldn't grow. Move out the part your change touches first.
  - `node .github/scripts/file-sizes.cjs` lists the files your branch touches that are over, and CI posts the same
    list on the pull request. Nothing fails, so the list is yours to act on: split each file, or say in the pull
    request why not.
- Group the frontend's source by feature, never by kind of file.
  - A folder in `frontend/src/` is named for what its code is about, in the glossary's term (`projects/`), and
    holds all of it: pages, components, logic, its `api.ts`, its tests and their `fixtures.ts`. Don't add
    `components/`, `hooks/`, `utils/`, `shared/` or `common/`.
  - A test sits beside the file it covers, and a test of a behaviour sits in the feature it exercises. `src/test/`
    holds only the helpers that every feature's tests use.
  - The files directly in `src/` are the shell: the routes that put the features together, and what every feature
    uses. Code that only some features share goes in a small folder named for its concern, as `auth/` is.
  - Imports between features go one way: a feature that builds on another may import from it, never the reverse.
    The routes put one feature's section on another's page, as `ProjectDetailPage` takes its sections as children.
  - A feature folder stays flat until it has a second concern, and then splits by concern, not by kind.
- Keep a `.tsx` file to what the screen looks like, and put its logic in `.ts` files, where it can be unit tested.
  - A component is JSX, its props and calls to the hooks that give it data. It may keep `useState` for something
    only it shows, `useId`, a `useRef` to an element, and a line or two that chooses what to render.
  - State with its effects and handlers (loading, saving, deleting, keys, navigation) goes in a `use…` hook in a
    `.ts` file named for its concern, beside the component (`projects/projectDetail.ts`). The hook returns what the
    component renders and the functions it calls.
  - A hook holds state and effects only. What the next state is, what a label says and what is sent are plain
    exported functions (`projects/projectName.ts`), unit tested as tables.
  - ESLint refuses `useEffect`, `useLayoutEffect` and `useReducer`, and values from an `api.ts`, `api/` or
    `telemetry`, in a `.tsx` file outside the tests. Answer it by moving the code, never by disabling the rule.
- The API's contract is committed as `backend/AppTemplate.Api.Tests/openapi.snapshot.json`, and a backend test fails
  when the OpenAPI document differs from it. When a change to the contract is intended, rewrite the snapshot with the
  command in the failure message and commit it, so the reviewer sees the change as a diff.

### Sign-in and data ownership

- Every API endpoint needs a signed-in user unless it's marked `AllowAnonymous` (`/health`, OpenAPI, Scalar).
  See `backend/AppTemplate.Api/Authentication/` and the README's "Sign-in" section.
- Projects belong to a user. `AppTemplateDbContext` filters them to the current user and sets the owner on new
  ones. Anything added under a project should only be reached through its project, so a new endpoint must look
  that up first, or it can reach another user's data.
- Local dev, E2E and PR previews use test sign-in (`Bearer test:<name>`); production never turns it on.

### Database

- The schema is owned by DbUp scripts in `backend/AppTemplate.Database/Scripts/`, not EF Core
  migrations. For a schema change, add a new numbered script (e.g. `0003-Description.sql`) and
  never edit one that has already shipped. Keep the EF model in `AppTemplate.Api` in sync with it.
- When the schema changes, review the preview seed data (`.github/scripts/preview-seed-data.json`,
  loaded through the API by `.github/scripts/seed-preview.sh`) and update it if needed, so new
  previews show the new data (e.g. a new field on projects).
- Production is an always-on Azure SQL Basic database, and PR previews are Azure SQL serverless, which
  auto-pauses. Keep the transient-error retry handling
  in `Program.cs` and `DbUpRunner.cs` intact.

### Infrastructure

- Bicep in `infra/` owns **all** App Service app settings. Add new settings in
  `infra/modules/appservice.bicep` (and `infra/preview.bicep` for previews), never by hand in the
  portal.
- The templates don't manage identities, role assignments or database users. Production's are set
  up manually (see README). Preview web apps' database users are created by the `deploy-preview`
  job (`.github/scripts/preview-db-user.sql`), so don't add manual steps for them.
- The SQL servers only let in addresses inside Azure, and GitHub runs some jobs on runners outside
  it. A workflow step that connects to a database from the runner must come between
  `.github/scripts/sql-firewall.sh open` and `close`, as the migrations do, and should run its SQL
  with the Database CLI (`--run-script`) rather than `sqlcmd` or `azure/sql-action`, which can't
  sign in on those runners (see the README's "Database Access From Deployments" section).
- Pushes to `main` deploy to production, so treat changes to `ci.yml` and `infra/` with care.

## Pull requests

- Keep PRs small and focused, and follow `.github/PULL_REQUEST_TEMPLATE.md`.
- Open one or more PRs for each ticket, never one large PR that spans several tickets.
- Base each PR on `main`, so that PRs can be worked on in parallel. Stack a PR on another only when it needs that
  PR's changes, and then open it without waiting for that PR's review.
- Split a ticket too large for one PR vertically: into smaller features that could each ship on their own, each with
  its API and UI changes. Splitting it into an API PR and a UI PR is the last resort.
- When a branch changes, `update-pr-branches.yml` merges it into each open PR based on it and pushes the merge: `main`
  into the PRs based on `main`, and a PR's branch into the PRs stacked on it, all the way up the stack. It does the
  same for a PR that opens behind `main`. So pull a PR's branch before you add to it.
- Make sure the backend and frontend checks pass for the areas you touched.
- When a change affects the UI, take screenshots and attach them to the PR description, as
  `docs/agents/screenshots.md` says.
- Answer the PR template's "App template" line in every PR: does the template this app was built from need the same
  change? Before opening the PR, compare the files it changes with the shared parts in `docs/agents/app-template.md`.
  When the template needs the change, open the template's issue or PR yourself and link it, without asking first;
  when it doesn't, write "Not needed:" and a reason of a few words. "Needed" without a link is not an answer. Nothing
  checks the answer, so don't leave the line empty.
- Leave out of the description what GitHub already shows, so a push or a new PR in the stack doesn't mean editing it:
  - A stacked PR names only the PR directly below it ("Stacked on #N"), never the whole stack.
  - Don't state test totals or CI results. CI's checks and its test-results comment show them.

## Agent skills

### Issue tracker

Issues are tracked in GitHub Issues for `dylan-smith/AppTemplate`, using the `gh` CLI. See
`docs/agents/issue-tracker.md`.

### Triage labels

Uses the five default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See
`docs/agents/triage-labels.md`.

### Parallel work

Tickets with no open blocker are implemented at the same time, one git worktree and one pull request each. How to set
a worktree up, and how to cut and schedule tickets for it, is in `docs/agents/parallel-work.md`. Read it when running
`/to-tickets`: its rules for cutting tickets override the skill's.

`/implement` with no ticket named, like any request to implement a spec, means every ticket of the spec, and this
overrides the skill's "commit to the current branch". With one ticket named, implement only that one.

- The session orchestrates and implements no ticket itself.
- Each ticket gets one `implementer` subagent in its own worktree, started as soon as `docs/agents/parallel-work.md`
  ("Scheduling") lets it start.
- Each subagent pushes its branch and opens its pull request when its ticket is complete, without asking. Never push
  `main`, and never merge.
- When an implementer reports, the session reviews its pull request as `docs/agents/parallel-work.md`
  ("Scheduling") says.
- The session works through the whole dependency graph, sending status notes but never stopping to ask the user.
  Questions and decisions wait for one end report: every pull request, what was verified and how, and every question.

### Testing

Each behaviour is tested once, at the lowest of six layers that can show it: unit, API, route, SQL Server, E2E and
smoke. What each layer is for, and how to keep the number of tests down, is in `docs/agents/testing.md`.

### Models

In Claude Code, a session starts on Fable (`.claude/settings.json`) and a subagent started to implement a ticket is
the `implementer` agent, which runs on Opus (`.claude/agents/implementer.md`); a request that names a model wins.
A brief to a subagent passes on the session link for its commits and leaves the model name to the subagent.
The `mattpocock-skills:code-review` skill's two sub-agents are the `reviewer` agent (`.claude/agents/reviewer.md`).

### Demo video

`/demo-video` (`.claude/skills/demo-video/SKILL.md`) records a captioned, narrated tour of the running app as an MP4,
from the storyboard in `frontend/demo/tour.spec.ts`. A change that alters a screen the tour visits can break the
storyboard without failing a check, since CI doesn't run it: it is brought up to date when the next video is made.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root, created when they're first needed. See
`docs/agents/domain.md`.

### Grilling

A grilling session (`/grill-with-docs`) settles what to build: behaviour, scope, vocabulary and decisions. How the work
is split into tickets and pull requests is settled afterwards, by `/to-tickets`, so a grilling question or a spec
leaves it out.

When a grilling session settles a change to a rule the code already has, find every place the code applies that rule
before the session ends, and ask the user about each one whose behaviour the change shifts.

A grilling session changes no files: no code, glossary or ADR. A term it settles goes into the spec with its
definition, by `/to-spec`, and into `GLOSSARY.md` in the pull request of the ticket that implements it.

A spec's implementation decisions bind on what was settled: the behaviour, the contract's fields and their rules, the
schema's columns and the wording the user sees. How the code shapes them (how fields are grouped, which type or
function holds them, how a test expresses a case) is the pull request's to decide, unless the spec says the grilling
session settled it. An example value in a spec, such as a label or a message, matches how the app formats such a value
today, or is marked illustrative.
