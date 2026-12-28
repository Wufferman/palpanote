# Palpanote: agent instructions

The project is called **Palpanote** (not "Bodychart Journal"). Use that name for
the app, the package, the Docker image and the docs.

## When the user says "go"
1. Read `docs/PROMPT.md` in full. It is the build brief and the source of truth.
2. If `docs/PLAN.md`, `docs/DECISIONS.md` or `docs/PROGRESS.md` exist, read them
   first and resume from PROGRESS. Otherwise begin at milestone 1.
3. Work autonomously through every milestone, as the brief describes.

## Repository and git
- GitHub repository: `Wufferman/palpanote` (public, default branch `main`).
- Commit and push work to the session's `claude/...` development branch. Pushing
  to `main`, enabling Pages or opening a PR needs explicit approval from the
  user. Releases are made by the Publish workflow when a new `version` in
  package.json reaches `main` (docs/PUBLISHING.md); never push tags. Until then, write the exact steps in
  `docs/PUBLISHING.md` (the brief's fallback when REPO is empty).
- Conventional Commits. Run lint, type check and tests before each commit.
- Never put personal data, emails, local paths or private hostnames in the repo.

## Environment notes (checked 2026-12-28)
- Node 22 and npm 10.
- Playwright: the project's `@playwright/test` (1.66) is newer than the
  preinstalled browsers in `/opt/pw-browsers` (1.63). Leave those alone and
  download the matching browsers to the default cache instead:
  `env -u PLAYWRIGHT_BROWSERS_PATH npx playwright install chromium webkit`
  and `env -u PLAYWRIGHT_BROWSERS_PATH npx playwright install-deps chromium webkit`.
  Run the browser tests and `scripts/screenshots.mjs` with
  `env -u PLAYWRIGHT_BROWSERS_PATH` in front as well. CI installs its own browsers.
- Keep `@types/node` on the oldest supported Node.js major (22); Dependabot
  skips its major updates.
- Docker: the daemon is not started automatically. Start it with `dockerd &`.
  Docker Hub rate-limits pulls (HTTP 429), so pull base images from
  `public.ecr.aws/docker/library/...` (for example `node:22-alpine`) and
  `public.ecr.aws/nginx/nginx-unprivileged:alpine`. Multi-arch builds use buildx.
- Tools for re-saving PDFs in tests (install with apt and pip if missing):
  qpdf, mutool (mupdf-tools), Ghostscript, pdftotext (poppler), pypdf, pikepdf.
- `gh api` (REST) works. `gh auth status` may report the token as invalid; ignore that.
