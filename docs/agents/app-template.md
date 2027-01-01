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

Those are the only two answers. "Needed" without a link, or a note that leaves it for the maintainer to carry over,
is not one: when the template needs the change, opening its issue is part of opening this pull request, and needs no
one's go-ahead. If it can't be opened, because the tool or access is refused, tell the user so, and don't call the
pull request done until there is a link. When the pull request grows after the issue is opened, add what changed to
the issue.

A pull request that changes nothing shared says so the same way ("Not needed: nothing shared"). Dependabot's pull
requests need no answer, since the template has a Dependabot of its own.

In the template, the app is named after the template itself, so `AppTemplate` in a path or in code is the template's
name there. Its `scaffold/` folder has no counterpart here. Carrying a change from the template into an app that
already exists is not covered.

## Shared parts

The parts of this repo that came from the template and still correspond to it. Add a part when the template gains
its counterpart, and remove one when the two stop corresponding.

- **Workflows and scripts**: in `.github/`, the workflows, the issue and pull request templates, the CodeQL and
  Dependabot configuration, and the `.sh`, `.cjs` and `.sql` scripts in `scripts/`.
- **Infrastructure**: everything under `infra/`.
- **Agent and contributor docs**: `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `README.md`, `SECURITY.md` and
  everything under `docs/agents/`, this doc included. The conventions in `AGENTS.md` matter most: a rule learned here
  is a rule every new app needs.
- **The demo video**: the `/demo-video` skill in `.claude/skills/demo-video/`, and in `frontend/demo/` what records
  the video: `director.ts`, `overlay.ts`, `narration.ts` and `encode.ts`. The storyboard, `tour.spec.ts`, is each
  app's own, as are the skill's lines about what the app is and the card `overlay.ts` draws from the app's logo.
- **Claude Code configuration**: `.claude/settings.json` (the model, the hooks and the permission rules) and the
  agents in `.claude/agents/`.
- **Lint, build and dev configuration**: `.editorconfig`, `.gitattributes`, `.gitignore`, `.devcontainer/`,
  `AppTemplate.slnx`, `backend/Directory.Build.props`, the project files, and in `frontend/` the ESLint, Prettier,
  TypeScript, Vite and Playwright configuration, `index.html`, `.gitignore` and the scripts in `package.json`.
- **The Database CLI**: the C# files and the project file in `backend/AppTemplate.Database/`, and the two scripts
  that create the users and projects tables (`Scripts/0001` and `Scripts/0002`).
- **The API's shell and sign-in**: `Program.cs`, the app settings, `Authentication/` and `Data/` in
  `backend/AppTemplate.Api/`.
- **Users and projects in the API**: `MeController`, `ProjectsController`, `MeResponse`, `ProjectRequest`, `Project`
  and `User`, with their tests and the test helpers in `backend/AppTemplate.Api.Tests/`.
- **The frontend's shell and sign-in**: the files directly in `frontend/src/` (the routes are in `routes.tsx`),
  `frontend/src/auth/` and `frontend/src/api/`, with their tests and the test helpers `renderAt.tsx`,
  `mockFetch.ts` and `projectFixtures.ts` in `frontend/src/test/`.
- **Projects in the frontend**: `frontend/src/projects/`.
- **E2E tests**: in `frontend/e2e/`, the specs `a11y.spec.ts`, `auth.spec.ts`, `load.spec.ts`, `projects.spec.ts` and
  `smoke.spec.ts`, and what they run on: `axeScan.ts`, `fixtures.ts`, `urls.ts`, `load.global-teardown.ts` and
  `smoke.global-setup.ts`.

Anything not listed here is not shared, so code that only this app has needs no entry. A shared file can still get a
change that isn't shared: adding a feature of this app's own to the projects page changes a shared file, and the
answer is "Not needed: this app only".
