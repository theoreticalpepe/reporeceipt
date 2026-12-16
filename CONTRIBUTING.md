# Contributing

Thanks for helping improve RepoReceipt.

## Principles

- Local-first: project archives must remain in the user's browser.
- No API keys, accounts, telemetry, analytics, or required backend.
- Never execute uploaded project code.
- Prefer explainable evidence over opaque scores.
- Keep the experience fast, accessible, responsive, and dependency-free.
- Do not claim security, correctness, or code quality based on filename heuristics.

## Before opening a pull request

1. Describe the user problem and proposed change.
2. Keep changes focused and document new detection rules.
3. Run `npm install`, `npx playwright install chromium firefox`, and `npm test`.
4. Test **Explore a demo**.
5. Test at least one real ZIP with nested folders and common ignored directories.
6. Test malformed, encrypted, and unsupported archives fail safely.
7. Check narrow mobile layouts and keyboard operation.
8. Confirm no source content is transmitted over the network.

## Adding a detector

A detector should point to the exact filename or manifest evidence that triggered it. Include a useful explanation and avoid implying that absence means a project is defective.
