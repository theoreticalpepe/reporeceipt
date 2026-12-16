# Security policy

## Scope

RepoReceipt is a static browser application that reads ZIP metadata and selected text manifests locally. It does not execute files from analyzed projects and does not send project archives to a server.

## Reporting a vulnerability

Please do not publish exploitable details in a public issue. Contact the repository owner privately through GitHub's security advisory feature if it is enabled. Include the affected version, browser, reproduction steps, and impact.

## Safe-use notes

- Analyze archives from sources you trust.
- Do not treat RepoReceipt as a malware scanner or security audit.
- The app validates ZIP directory and local-header boundaries, rejects encrypted and multi-disk archives, applies path and size limits, bounds manifest decompression, and checks manifest CRC values. It does not extract files to disk.
- Only the root package manifest is read for dependency names; other project file contents are not inspected.
- No client-side archive parser can promise perfect safety.
- Never add telemetry or upload behavior without explicit, informed user consent and clear documentation.
