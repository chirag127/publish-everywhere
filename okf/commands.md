---
type: Reference
description: Verified install, lint, test, build, publish and site commands for publish-everywhere.
tags: [commands, ci, tooling]
generated: { by: claude-code, at: 2026-12-10 }
sources:
  - id: pkg
    resource: package.json
    title: package.json scripts
  - id: ci
    resource: .github/workflows/ci.yml
    title: CI workflow
---

# Commands

Requirements: Node 22 or newer, pnpm 9 (`packageManager` in `package.json`).[^pkg]
The site needs Hugo extended 0.138 or newer and the `themes/PaperMod` submodule.

| Job | Command | Runs |
| --- | --- | --- |
| Install | `pnpm install --frozen-lockfile` | pnpm |
| Lint | `pnpm lint` | `biome check src` |
| Format | `pnpm format` | `biome format --write src` |
| Test | `pnpm test` | `vitest run` |
| Coverage | `pnpm test:coverage` | `vitest run --coverage` |
| Build | `pnpm build` | `tsc` to `dist/` |
| Publish | `pnpm start` | `tsx src/publish.ts` |
| Site | `pnpm deploy` | `hugo --minify` |
| Env check | `pnpm verify-env` | `tsx src/verify-env.ts` |
| Link check | `pnpm verify-links` | `tsx src/verify-links.ts` |
| Seed | `pnpm seed` | `tsx src/seed-content.ts` |

CI runs install, lint, test and build in that order.[^ci]

## Observed output (2026-12-10, Windows checkout)

- `pnpm test`: `Test Files  12 passed (12)`, `Tests  98 passed (98)`.
- `pnpm build`: `> tsc` with no errors, exit 0.
- `pnpm lint`: `Checked 61 files`, but `Found 61 errors`, all of the
  `format` kind. The checkout has `core.autocrlf=true`, so files are CRLF,
  and Biome expects LF. CI on Linux checks out LF. [LIKELY] Healthy output
  is `Checked 61 files in ...ms. No fixes applied.` with exit 0.

[^pkg]: package.json, `scripts` and `engines`.
[^ci]: .github/workflows/ci.yml.
