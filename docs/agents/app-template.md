# App template

This app was built from the app template, `dylan-smith/AppTemplate`, and new apps start from it too. The template
only keeps up with what its apps learn if their changes are carried across, so every change to a part of this repo
that the template also has gets an answer to one question: does the template need the same change?

## Answering the question

Answer when you write a pull request, before you open it. Compare the files the pull request changes with the
shared parts below. If it changes any of them, decide whether a new app would want the change, and write the answer
under "## App template" in the description:

- When the template needs it, open the template's pull request or issue and link it, such as
  `dylan-smith/AppTemplate#12`: a pull request when the change is ready to make there, an issue when it isn't. Say in
  it which pull request here it comes from.
- When it doesn't, write "Not needed:" and a reason of a few words.

A pull request that changes nothing shared says so the same way ("Not needed: nothing shared"). Dependabot's pull
requests need no answer, since the template has a Dependabot of its own.

In the template, the app is named after the template itself, so `AppTemplate` in a path or in code is the template's
name there. Its `scaffold/` folder has no counterpart here. Carrying a change from the template into an app that
already exists is not covered.

## Shared parts

The parts of this repo that came from the template and still correspond to it. Add a part when the template gains
its counterpart, and remove one when the two stop corresponding.

- **Workflows and scripts**: everything under `.github/`, except the preview's seed data
  (`.github/scripts/preview-seed-data.json`), which is this app's own.
- **Infrastructure**: everything under `infra/`.
- **Agent and contributor docs**: `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `README.md`, `SECURITY.md`, this
  doc and `docs/agents/parallel-work.md`. The conventions in `AGENTS.md` matter most: a rule learned here is a rule
  every new app needs.
- **Lint, build and dev configuration**: `.editorconfig`, `.gitignore`, `.devcontainer/`, `AppTemplate.slnx`,
  `backend/Directory.Build.props`, the project files, and the files directly in `frontend/` (ESLint, Prettier,
  TypeScript, Vite and Playwright configuration, and `package.json`, though not its dependency updates).
- **The Database CLI**: the code in `backend/AppTemplate.Database/`, though not the scripts in `Scripts/`.
- **The API's shell and sign-in**: `Program.cs`, the app settings, `Authentication/` and `Data/` in
  `backend/AppTemplate.Api/`.
- **Users and projects in the API**: `MeController`, `ProjectsController`, `MeResponse`, `ProjectRequest`, `Project`
  and `User`, with their tests and the test helpers in `backend/AppTemplate.Api.Tests/`.
- **The frontend's shell and sign-in**: the files directly in `frontend/src/` (the routes are in `routes.tsx`),
  `frontend/src/auth/` and `frontend/src/api/client.ts`, with their tests and the test helpers `renderAt.tsx`,
  `mockFetch.ts` and `projectFixtures.ts` in `frontend/src/test/`.
- **Projects in the frontend**: `api/projects.ts`, and `ProjectsPage`, `ProjectDetailPage`, `NotFoundPage` and
  `parseId` in `pages/`, with their tests.
- **E2E tests**: everything under `frontend/e2e/`.

Code that only this app has is not shared. A shared file can still get a change that is: adding a feature of this
app's own to the projects page changes a shared file, and the answer is "Not needed: this app only".
