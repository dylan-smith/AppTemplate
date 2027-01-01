# Parallel work

Several tickets can be implemented at the same time on one machine, each by its own agent in its own git worktree.
This doc says how to set a worktree up for a ticket, how to work inside one, and how to cut and schedule tickets so
that more than one can be in progress.

## A worktree for a ticket

One ticket gets one worktree, one branch and one pull request. The worktree is a checkout of its own, so builds and
test runs in it don't touch another ticket's.

1. **Create it** from the latest `main`, on a branch named for the ticket. Fetch first, because the clone's
   `origin/main` is only as new as its last fetch: `git fetch origin main`, then `git worktree add
   .claude/worktrees/issue-<number> -b issue-<number> origin/main`. `.claude/worktrees/` is ignored by git. Base it
   on another ticket's branch only when the ticket needs that branch's changes (see "Scheduling" below).

   A worktree your tool created for you serves as well, but nothing fetched before it was made, so bring it up to
   date before any work: `git fetch origin main`, then `git merge --ff-only origin/main`. In Claude Code a
   `SessionStart` hook (`.claude/settings.json`) does this when a session starts in a worktree.
2. **Install its dependencies.** A new worktree has no `node_modules` and no build output, since neither is in git.
   Run `npm ci` in `frontend/` and `dotnet build` at the root, which restores first. Playwright's browsers are
   installed once for the machine, not for each worktree.

   On Windows, `npm ci` fails with `EPERM` when a process still holds a file in `node_modules`, usually a server
   started in this worktree and not stopped. `frontend/exitWithParent.ts` stops Vite when what started it goes, so a
   leftover is rarer, but not ruled out. Stop the worktree's own servers, in PowerShell from its root, then run
   `npm ci` again, since the failed one removed part of `node_modules`:

   ```powershell
   $root = (git rev-parse --show-toplevel) -replace '/', '\'
   Get-CimInstance Win32_Process -Filter "Name='node.exe' OR Name='dotnet.exe' OR Name='AppTemplate.Api.exe'" |
     Where-Object { ($_.CommandLine -replace '/', '\') -match [regex]::Escape($root) + '\\(frontend|backend)\\' } |
     ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
   ```

   It stops only the servers (Vite, Playwright, the API) whose command line runs from this checkout's `frontend\` or
   `backend\`, written with either slash, so never an editor, another worktree's servers or the main checkout's.
   Never stop `node` or `dotnet` by name alone.
3. **Give it its own E2E ports.** Set both variables on every E2E run in a worktree, from the ticket's number:

   | Variable       | Value                 | Default |
   | -------------- | --------------------- | ------- |
   | `E2E_API_PORT` | 20000 + ticket number | 5269    |
   | `E2E_WEB_PORT` | 30000 + ticket number | 4173    |

   For ticket 67, from `frontend/`:

   ```bash
   E2E_API_PORT=20067 E2E_WEB_PORT=30067 npm run test:e2e
   ```

   In PowerShell, set `$env:E2E_API_PORT` and `$env:E2E_WEB_PORT` first.

   Each run then starts its own API, with its own in-memory database, and its own web server built to call that
   API. `frontend/e2e/urls.ts` reads the two variables, and everything else takes its addresses from there, so a
   spec or fixture never names a port. The defaults are for the main checkout and CI: a worktree that runs on them
   fails when another run already has them, or reuses that run's web server and tests the wrong build.

The other checks (`dotnet test`, `npm test`, lint, format and build) use no ports and need nothing set.

When the pull request has merged, remove the worktree with `git worktree remove <path>`.

## Working in an isolated worktree

A Claude Code session started in a worktree, and every subagent it starts, is isolated to that worktree: the harness
refuses any command or write that it can't verify stays inside. Each refusal costs a retry, so work within the
checks:

- **Run git as one plain command per call, from the worktree.** `git fetch origin main` in one call, then
  `git merge --ff-only origin/main` in the next. Git chained with `&&` or `;`, or inside a loop or pipeline, is
  refused as "too complex to verify", and so can be a loop whose search pattern only contains the word "git".
- **Move with relative paths.** The shell starts in the worktree, so
  `cd frontend && npm ci > <scratch>/issue-<number>/npm-ci.log 2>&1` runs. A
  chained command is refused when its text contains "git" anywhere, though it runs no git: the worktree's absolute
  path when the checkout is under a folder named `git` (`E:\git\...`), or a path such as `../.github`.
- **Keep a ticket's temporary files in `<scratch>/issue-<number>/`**, a folder of its own in the session's scratch
  directory (`<scratch>`), outside the repo: its scripts, logs, screenshots and pull request or commit bodies. Every
  agent a session starts shares that scratch directory, so a file left in its root can be overwritten, or run, by
  another ticket's agent.
- **Put multi-step git or `gh` work in a script file** in the ticket's scratch folder, and run it with `sh <path>`.
- **Stay in your own worktree.** Reading another worktree's files works, but a write there is refused, and so is
  pointing git at another checkout with `git -C <path>`.
- **Review a ticket's work against its pull request's base, as the remote has it.** That is `origin/main` for a
  ticket based on `main`, and `origin/issue-<blocker>` for a stacked ticket. Fetch it first (`git fetch origin main`
  or `git fetch origin issue-<blocker>`), then diff against it (`git diff origin/main...HEAD`, or
  `origin/issue-<blocker>...HEAD`). Never use the local `main`: the `SessionStart` hook moves the worktree's own
  branch and never local `main`, so local `main` is stale and a diff against it takes in changes that have already
  merged.

To run another pull request's code, such as to retake its screenshots, check it out in your own worktree:

1. Commit your own changes, so the worktree is clean.
2. `git fetch origin <branch>`, then `git checkout --detach origin/<branch>`. Run `npm ci` again if the branch
   changes `frontend/package-lock.json`.
3. Do the work, and delete any files it leaves behind.
4. `git checkout <your branch>` to go back, and run `npm ci` again if step 2 needed it.

## Cutting tickets for parallel work

Two tickets can both be based on `main` only when neither needs the other's changes, and they merge without
conflict only when they change different files. When breaking a spec into tickets:

- **The first slice goes first.** It lays the path through every layer: schema, API, screen and tests. Every later
  ticket builds on it, so each starts once its branch is pushed, stacked on its pull request.
- **After it, cut tickets so they change different files where they can.** Prefer a ticket that adds files to one
  that grows a file another ticket also changes. When several tickets would all change one large file, such as a
  screen kept in a single component, split that file by concern first, in a ticket of its own, so the later tickets
  each have their own file to change.
- **List only the blockers a ticket truly needs.** A blocker is a ticket whose code this one can't be written
  without. Coming later in the spec, or touching the same feature, doesn't make a ticket a blocker. Every blocker
  listed without need is a ticket stacked on another, or waiting for its branch, when it could have started from
  `main`. Record blockers as `docs/agents/issue-tracker.md` says ("Blocking").
- **List in a ticket the files it is expected to change**, so that overlap between tickets shows before work starts.
  This overrides the `/to-tickets` skill's advice to leave paths out: paths go stale in a ticket that waits, and here
  a ticket is implemented soon after it is written. When two tickets with no blocking edge between them list the same
  file, change the breakdown before publishing it: make one block the other, or split the file first, as above.
- **Carry every user story and every sentence of the Solution into a ticket.** Each ticket lists the user stories, by
  number, and the sentences of the spec's Solution that it delivers, and has an acceptance criterion for each one. The
  breakdown is ready to publish when every user story and every Solution sentence is in a ticket's list, or in a
  left-out list with the reason it is left out. The agent shows the user the left-out list with the proposed
  breakdown, and posts it, with its reasons, as a comment on the spec's issue when the tickets are published.

Some work stays in order: slices of one screen that build on each other are blocked by each other, and that is
correct.

## Scheduling

Who implements a spec's tickets, and when, is in `AGENTS.md` ("Parallel work"). The session that starts the subagents
schedules them by the rules below and reviews each pull request.

The standing brief of each subagent is its definition in `.claude/agents/`, so its prompt adds only what the
definition can't know. An `implementer` is given the ticket's number, the branch to base it on, and what `AGENTS.md`
("Models") and the rules below tell a brief to pass on.

When an implementer reports, the session runs the `mattpocock-skills:code-review` skill on that ticket's pull request,
against the base that "Working in an isolated worktree" names, even when its own read of the diff finds nothing. Both
of the skill's sub-agents are the `reviewer` agent, whose definition replaces the standards sources, the smell
baseline and the briefs that the skill says to put in their prompts. Each prompt gives the axis (Standards or Spec),
the pull request's number, the diff command, the commit list and the ref to read the code at, and the Spec one also
the numbers of the ticket and its spec.

A finding that would add behaviour, a column, an API field or a validation or business rule that neither the spec nor
the ticket has is a question for the user, even when it corrects a fault: it goes in the session's end report, nothing
is built for it meanwhile, and the other tickets carry on. The session sends every other finding worth acting on, such
as a bug in behaviour the spec describes or a missing test, back to an implementer to fix on the branch. A finding
that changes no behaviour, such as a duplicated block, a shape that should be one type or a misleading name, is always
worth acting on: it goes back to be fixed on the ticket's branch, or in a pull request stacked on it when the fix
touches code outside the ticket, with no ticket opened for it. A line of the spec about the code's shape is no reason
to keep a shape a reviewer faults, unless the grilling session settled it (`AGENTS.md`, "Grilling"). The ticket is
done once those fixes are pushed and the pull request's checks pass again, even with a question still open.

Every ticket that can start is implemented at the same time, one worktree and one pull request each. Which branch a
ticket starts from is `AGENTS.md`'s rule ("Pull requests"):

- A ticket with no open blocker is based on `main`.
- A ticket whose blocker has its branch pushed starts stacked on it. Create its worktree from the blocker's branch,
  not `main`: `git fetch origin issue-<blocker>`, then `git worktree add .claude/worktrees/issue-<number>
  -b issue-<number> origin/issue-<blocker>`, and open its pull request with that branch as the base
  (`gh pr create --base issue-<blocker>`). A ticket with two open blockers starts once one branch has both their
  changes, such as the second blocker's when it is stacked on the first.
- A ticket whose blocker has no branch pushed yet waits for that branch. The blocker's implementer pushes its branch
  as soon as the changes the waiting tickets build on are committed, such as a first slice's path through every layer,
  and at once messages the session with the branch's name and what the waiting tickets can already build on (in
  Claude Code, `SendMessage` to `main`). It then carries on with its ticket. The session's brief to that implementer
  asks for this, and the session starts each waiting ticket when the message arrives.
- When the blocker's branch gets new commits, `update-pr-branches.yml` merges them into the stacked branch and pushes
  the merge, and from there into whatever is stacked on that one. No implementer is resumed to merge them. An agent
  still working on a stacked ticket pulls its own branch before adding to it: `git fetch origin issue-<number>`, then
  `git merge origin/issue-<number>`.
- A conflict the workflow can't resolve, with the blocker's branch or with `main`, stays on the pull request: the
  workflow comments when Claude tried and failed within the job's time limit, and otherwise only GitHub's conflict
  mark shows it. The session checks that each ticket's pull request is mergeable
  (`gh pr view <number> --json mergeable`) when it reviews it and before it reports, and sends a conflict back to the
  ticket's implementer, who merges the base branch and resolves it.
- When the blocker merges, GitHub deletes its branch and retargets the stacked pull request to `main`. From then it
  is like any other pull request, and `update-pr-branches.yml` is meant to merge `main` into it once it is
  retargeted, and again whenever `main` changes. An agent still working on the ticket checks that its branch has
  `origin/main` once the blocker has merged (`git fetch origin main`, then
  `git merge-base --is-ancestor origin/main HEAD`), and merges `origin/main` itself if it hasn't, to build on the
  blocker as it merged.
- When two tickets in progress turn out to change the same file, the one that merges second gets the conflict when
  `main` is merged into its branch, and the workflow resolves it or leaves it on the pull request, as above. That
  costs less than having run them in order.

When the last ticket is done, and before the end report, the session runs the Spec review of the
`mattpocock-skills:code-review` skill once more, given the spec instead of a ticket. It reads together the diff
against `origin/main` of each of the spec's branches that has nothing stacked on it, so its prompt gives each one's
pull request, diff command, commit list and ref. The review is done when every user story and every sentence of the
spec's Solution is in that code, is in the left-out list on the spec's issue, or is a finding. A requirement the spec
has and the code lacks goes to an implementer, on the branch of the ticket it belongs with, or in a pull request
stacked on one of those branches when it belongs with none, and the end report waits until those fixes are pushed and
their checks pass. What the spec doesn't settle is a question for the end report, as it is in a ticket's review.
