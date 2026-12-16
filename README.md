# RepoReceipt

**Your project has a story. Get the receipt.**

RepoReceipt is a free, open-source, browser-local project analyzer. Drop in a ZIP and get a visual snapshot of its languages, recognizable ecosystems, dependencies, structure, repository signals, and practical next steps.

## Try it

Open the GitHub Pages site once Pages is enabled, or run locally:

1. Download or clone this repository.
2. Open `index.html` in a current browser (Chrome, Edge, or Firefox).
3. Choose a project ZIP or select **Explore a demo**.

No build step, API key, account, backend, or package installation is required.

## Privacy by design

- ZIP processing happens in your browser.
- Source files are not uploaded to a server.
- No analytics, tracking pixels, or external runtime dependencies.
- RepoReceipt never executes project code.
- Share-card text and JSON reports contain project metadata, not source contents.

## Current capabilities

- ZIP central-directory parsing and local extraction of selected manifests.
- Language inventory and approximate file-size summary.
- Detection of common project ecosystems and frameworks from filenames.
- Dependency names from supported manifests.
- Explainable repository signals (README, license, tests, CI, environment template, Dockerfile, security policy).
- Heuristic project archetype and actionable suggestions.
- Demo mode, share-ready text card, JSON export, and print-to-PDF.

## Limits

This is an explainable inventory, **not** a code-quality grade, vulnerability scanner, dependency audit, or security assessment. Signals only describe files visible in the archive. ZIP64 and encrypted archives are not currently supported. The analyzer skips common generated/vendor directories such as `.git`, `node_modules`, `dist`, `build`, `coverage`, and `vendor`. Very large archives and individual files are limited for browser safety.

## Deploy on GitHub Pages

The included workflow deploys the repository root to GitHub Pages on pushes to `main`.

1. In the repository, open **Settings → Pages**.
2. Under **Build and deployment**, select **GitHub Actions** as the source.
3. Push to `main` (or run the workflow manually from Actions).
4. Wait for the **Deploy RepoReceipt to GitHub Pages** workflow to finish.

## Development

This is intentionally a static, dependency-free app. Edit `index.html` and open it in a browser. Please test both the demo and a real ZIP before submitting a change.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Security reporting guidance is in [docs/SECURITY.md](docs/SECURITY.md).

## License

MIT. See [LICENSE](LICENSE).
