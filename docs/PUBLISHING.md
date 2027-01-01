# Publishing

The repository `Wufferman/palpanote` exists. Development happened on the
branch `claude/elegant-keller-id3oph`, where CI runs. Merging to `main`,
enabling GitHub Pages and making the image public are left to the repository
owner (releases are automatic, see section 3). These are the exact steps.

## 0. Before publishing: scan for secrets and personal data

The automated scan (see the final report in the pull request) found nothing.
To repeat it yourself on the full history:

```bash
git clone https://github.com/Wufferman/palpanote.git && cd palpanote
git fetch origin claude/elegant-keller-id3oph
docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:latest git /repo --log-opts="--all"
```

```bash
git log --all --format='%an <%ae>' | sort -u
```

Every author should be a GitHub noreply address or the Claude noreply address.
Stop if anything unexpected appears.

## 1. Merge the work to main

Open a pull request from `claude/elegant-keller-id3oph` to `main` on GitHub,
check that CI is green, and merge it. Do not force-push to `main`.

## 2. Enable GitHub Pages (demo)

Settings → Pages → Build and deployment → Source: **GitHub Actions**.

Or with the GitHub CLI:

```bash
gh api -X POST repos/Wufferman/palpanote/pages -f build_type=workflow
```

The "Pages demo" workflow runs after each successful CI run on `main`. To run
it at once: Actions → Pages demo → Run workflow, or:

```bash
gh workflow run pages.yml --repo Wufferman/palpanote --ref main
```

The demo is then at https://wufferman.github.io/palpanote/. Check that:

* the yellow banner says "Demo - do not enter real client data";
* the fictional client K-1042 opens with 5 sessions;
* "Download sample PDF" downloads a file that imports again;
* the brand switcher changes to "Nordlys Journal" and "Havbris Notes";
* after one visit, the demo also loads with the network turned off.

## 3. Releases are automatic

Nobody tags by hand. After each successful CI run on `main`, the "Publish"
workflow:

1. publishes the image `ghcr.io/wufferman/palpanote` for linux/amd64 and
   linux/arm64 as `latest`, `main` and `sha-<commit>` (CI has already
   smoke-tested it);
2. reads `version` from `package.json`. If there is no `v<version>` tag yet,
   it also publishes the image as `<version>` and `<major>.<minor>`, creates
   the tag and the GitHub release with that version's CHANGELOG section as
   notes, and attaches the static-hosting downloads:
   `palpanote-<version>-static.zip` (neutral brand, ready to upload),
   `palpanote-<version>-static-kit.zip` (export with your own brand using
   Node.js only) and `SHA256SUMS`. See docs/STATIC_HOSTING.md.

If the registry with the base images is busy, the image build is tried again
after 2 and then 5 minutes. If it still fails, nothing is released: open the
failed "Publish" run on GitHub later and choose **Re-run failed jobs**.

To release a new version, in a pull request:

* raise `version` in `package.json` (and run `npm install` so the lockfile
  matches), following semantic versioning;
* move the CHANGELOG's Unreleased items under `## [<version>] - <date>`;
* merge once CI is green. The release follows by itself.

New packages on GHCR are private, including the one the first push to `main`
creates. To make the image public (once; later pushes keep the setting): github.com →
your profile → Packages → palpanote → Package settings → Change visibility →
Public. Then check that it can be pulled without logging in:

```bash
docker logout ghcr.io
docker pull ghcr.io/wufferman/palpanote:0.6.0
docker run --rm -p 8080:8080 ghcr.io/wufferman/palpanote:0.6.0
```

## 4. After publishing

* Add the demo URL to the repository's About box (Settings → General, or the
  gear icon next to About).
* Enable Dependabot alerts and security updates (Settings → Code security).
* Enable private vulnerability reporting (Settings → Code security), which
  SECURITY.md refers to.
* Run the manual tests in [MANUAL_TESTS.md](MANUAL_TESTS.md) on a real iPad
  and with your booking system before using the app with real clients.
