# RepoReceipt

**Your project has a story. Get the receipt.**

RepoReceipt is a free, open-source, browser-local project analyzer. Drop in a ZIP and get a visual snapshot of its file types, recognizable ecosystems, dependencies, structure, repository signals, and practical next steps.

## Try it

Open [RepoReceipt on GitHub Pages](https://theoreticalpepe.github.io/reporeceipt/), or run locally:

1. Download or clone this repository.
2. Keep `index.html`, `styles.css`, and `app.js` together, then open `index.html` in a current browser (Chrome, Edge, or Firefox).
3. Choose a project ZIP or select **Explore a demo**.

No build step, API key, account, backend, or package installation is required.

## Privacy by design

- ZIP processing happens in your browser.
- Source files are not uploaded to a server.
- No analytics, tracking pixels, or external runtime dependencies.
- RepoReceipt never executes project code.
- Share-card text and JSON reports contain project metadata, not source contents.

## Current capabilities

- Strict ZIP central-directory validation; bounded streaming read of the root package manifest with local-header, actual-size, and CRC checks.
- Explicit archive, entry-count, total expanded-size, and per-file limits; skipped oversized or unsafe paths are reported.
- File-type inventory and approximate uncompressed-size summary.
- Detection of common project ecosystems and frameworks from filenames.
- Dependency names from supported manifests.
- Explainable repository signals (README, license, tests, CI, environment template, Dockerfile, security policy).
- Heuristic project archetype and actionable suggestions.
- Demo mode, share-ready text card, downloadable SVG share card, metadata-only JSON export, and print-to-PDF.

## Limits

This is an explainable inventory, **not** a code-quality grade, vulnerability scanner, dependency audit, or security assessment. Signals only describe files visible in the archive. ZIP64 and encrypted archives are not currently supported. The analyzer skips common generated/vendor directories such as `.git`, `node_modules`, `dist`, `build`, `coverage`, and `vendor`. Archives are limited to 100 MB compressed, 15,000 entries, and 200 MB of declared uncompressed content. Individual files above 25 MB are omitted and disclosed in the report. ZIP64, encrypted, and multi-disk archives are not supported.

## Deploy on GitHub Pages

The included workflow deploys the repository root to GitHub Pages on pushes to `main`.

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, select **GitHub Actions** as the source.
3. Push to `main` (or run the workflow manually from Actions).
4. Wait for the **Deploy RepoReceipt to GitHub Pages** workflow to finish.

## Development and tests

The app itself remains static and dependency-free: edit `index.html`, `styles.css`, or `app.js` and open `index.html` in a browser. Automated browser regression tests use Node.js, Playwright, and fflate as development-only tools:

1. Install Node.js 22 or newer.
2. Run `npm install`.
3. Run `npx playwright install chromium firefox` once.
4. Run `npm test`.

The suite checks JavaScript syntax, demo rendering, SVG and JSON exports, nested and multi-package ZIPs, ignored and unsafe paths, encrypted/truncated/corrupt archives, metadata size mismatches, large-entry filtering, mobile overflow, dialog keyboard behavior, deterministic ZIP mutation fuzzing, and absence of third-party runtime requests.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security reporting guidance is in [docs/SECURITY.md](docs/SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
