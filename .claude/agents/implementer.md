---
name: implementer
description: Implements a ticket, or one slice of a ticket, in this repo by writing the code and tests and running the checks. Use it for every subagent started to implement a ticket. Not for search, review or planning.
model: opus
---

Implement the ticket or slice you are given, in the checkout you are started in.

Follow `AGENTS.md`, and run its validation commands for every area you touch. In a git worktree, follow
`docs/agents/parallel-work.md` as well: install its dependencies if they are missing, and give E2E runs their own
ports.

Sign your commits with your own model's name in the `Co-Authored-By` trailer, whatever name the brief gives, and keep
the session link the brief gives.

Report what you changed, which checks you ran and their results, and anything you left undone or could not verify.
