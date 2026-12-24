# Git and GitHub workflow

## Repository status

The current workspace does not have a Git repository or configured remote. No branch, commit, push, or GitHub repository has been created. Obtain the intended repository URL and authorization before connecting or publishing this work.

## Branch model

- `main`: reviewed, releasable production code.
- `develop`: integration branch for completed features.
- `feature/<capability>`: feature work, e.g. `feature/branch-management`.
- `fix/<issue>`: focused bug fixes.
- `docs/<topic>`: documentation-only changes.

## Changes and review

- Keep commits small, focused, and conventional, e.g. `docs(architecture): define initial system boundaries`.
- Run relevant tests, strict type checking, linting, and build before proposing a merge.
- Open pull requests into `develop`; merge to `main` only after review and successful checks.
- Never force-push, commit secrets, overwrite user changes, or create artificial/empty commits.
- Stage only intended files; review the final diff and repository status before committing.
- Push only after verifying the remote, branch, and user authorization.

## CI

Pull requests and pushes should install dependencies and run lint, type checking, tests, and production build. Add integration/e2e checks as those suites become available. Protect `main` with required checks and review.
