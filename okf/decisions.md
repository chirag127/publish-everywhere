---
type: Reference
description: Key repository decisions for publish-everywhere, including domain migration, CI mirror policy and dependency maintenance.
tags: [decisions, domain, ci, dependencies]
generated: { by: claude-code, at: 2026-12-10 }
verified: 2026-12-10
sources:
  - id: hugo-deploy
    resource: .github/workflows/hugo-deploy.yml
    title: Hugo Pages and mirror deploy workflow
  - id: hugo-config
    resource: hugo.yaml
    title: Hugo site configuration
---

# Decisions

## Domain move to `publish-everywhere.oriz.in` (2026-12-10)

- Renamed site host from `omnidistribute.oriz.in` to `publish-everywhere.oriz.in`
  across `CNAME`, `hugo.yaml`, `static/robots.txt`, `README.md`, and GitHub
  Pages / repository homepage settings.[^hugo-config]
- Created a DNS-only CNAME record `publish-everywhere.oriz.in -> chirag127.github.io`
  in the Cloudflare `oriz.in` zone so GitHub Pages can serve and issue TLS
  for the domain. The old `omnidistribute.oriz.in` had no DNS record.
- Under the `oriz.in/<folder>/` consolidation plan, this site may move to a
  path under `oriz.in` later; keeping `publish-everywhere.oriz.in` working
  avoids downtime in the meantime.

## Optional mirror deploys in `hugo-deploy.yml` (2026-12-10)

- GitHub Pages (`deploy-gh-pages`) is the primary static site target.[^hugo-deploy]
- Replaced the deleted `cloudflare/pages-action@v1` with
  `cloudflare/wrangler-action@v4` (`pages deploy`).
- Added `continue-on-error: true` to the `digitalocean/action-doctl@v2` step
  so an expired or missing token does not fail the whole workflow.
- Removed `deploy-fleek` because `@fleek/cli` is no longer published on npm.

## Dependabot and branch hygiene (2026-12-10)

- Applied the compatible GitHub Actions bumps (`configure-pages@v6`,
  `github-script@v9`, `git-auto-commit-action@v7`, `megalinter@v10`,
  `vercel-action@v42`) and safe npm bumps (`axios`, `vitest`,
  `@vitest/coverage-v8`) directly on `main`.
- Deferred the grouped major upgrades (TypeScript 7, Vite 8, `@types/node` 26,
  `googleapis` 176, `dotenv` 17, `marked` 18) to a dedicated upgrade pass so
  the codebase stays green without breaking changes.
- Closed superseded Dependabot PRs and removed their branches plus the merged
  `fix-typescript-build-errors` branch to keep only `main` and `gh-pages`.

[^hugo-deploy]: .github/workflows/hugo-deploy.yml.
[^hugo-config]: hugo.yaml and CNAME.
