# Git and GitHub workflow

## Repository status

The audited workspace is on `main`; `origin` was verified to point to `https://github.com/muhib01793/consultancy-outfit-inventory-management.git`. The project owner has requested focused commits and pushes to `main` after each verified change. Recheck status, branch, and remote before every delivery; never overwrite unrelated work.

## Branch model

- Keep each commit scoped to a verified feature or closely related documentation update.
- Follow the owner's explicit `main`-branch delivery requirement for this repository; do not create or switch branches without instruction.

## Changes and review

- Keep commits small, focused, and conventional, e.g. `docs(architecture): define initial system boundaries`.
- Run relevant tests, strict type checking, linting, and build before proposing a merge.
- Push to the verified `origin/main` after relevant checks pass.
- Never force-push, commit secrets, overwrite user changes, or create artificial/empty commits.
- Stage only intended files, verify the staged diff, and confirm the push result.

## CI

Pull requests and pushes should install dependencies and run lint, type checking, tests, and production build. Add integration/e2e checks as those suites become available. Protect `main` with required checks and review.
