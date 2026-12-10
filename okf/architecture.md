---
type: Architecture
description: How publish-everywhere reads posts, fans them out to platform adapters, tracks state and builds the static site.
tags: [architecture, adapters, hugo]
generated: { by: claude-code, at: 2026-12-10 }
sources:
  - id: readme
    resource: README.md
    title: Repository README
  - id: publish
    resource: src/publish.ts
    title: Publish orchestrator
  - id: types
    resource: src/types.ts
    title: Adapter interface and shared types
---

# Architecture

## Sources

- Default source: Markdown files in `content/posts/`. A missing `slug` falls
  back to the file name.[^publish]
- Blog-network source (`--source=astro-blogs` or `SOURCE=astro-blogs`): reads
  `../oriz-blog-*/src/content/blog/*.{md,mdx}`. `BLOG_NETWORK_ROOT` overrides
  the root. Each cross-post sets the canonical URL back to the origin blog.
  The state key is `<niche>/<slug>`.[^readme]

## Fan-out

- `src/publish.ts` builds one `ADAPTERS` list with about 34 adapters
  (Dev.to, Hashnode, Medium, WordPress, Blogger, Mastodon, Bluesky, Telegram,
  GitLab, Gist and more).[^publish]
- Each adapter implements `Adapter` from `src/types.ts`: `name`, `enabled`,
  `publish(post)`, optional `update(post, postId)` and `validate()`.[^types]
- An adapter is enabled only when its credentials are set in the environment.
- Network calls go through `src/utils/retry.ts` (retry with backoff).

## State

- `.postmap.json` maps slug, then platform, to `{ url, postId, contentHash,
  lastUpdated }` (`PostMap` in `src/types.ts`).[^types]
- A content hash (`src/utils/hash.ts`) decides whether a post needs an update.
  `--force` re-publishes and `--dry-run` publishes nothing.[^publish]

## Automation

- `ci.yml`: lint, test and build on every push and PR.
- `publish-sync.yml`: runs `pnpm start` on pushes to posts or adapters and
  every 6 hours, then commits `.postmap.json`.
- `deploy-site.yml` and `hugo-deploy.yml`: build the Hugo site (PaperMod theme,
  `baseURL` `https://publish-everywhere.oriz.in/`) and deploy to GitHub Pages.
  The domain moved from `omnidistribute.oriz.in` on 2026-12-10. The DNS
  record is a DNS-only CNAME `publish-everywhere` to `chirag127.github.io` in
  the Cloudflare `oriz.in` zone.
- `hugo-deploy.yml` also pushes optional mirrors (Netlify, Vercel, Cloudflare
  Pages through `cloudflare/wrangler-action`, Firebase, Azure, Render, Surge,
  DigitalOcean). Each mirror uses `continue-on-error`, so a missing secret does
  not fail the run. The Fleek job was removed because `@fleek/cli` is gone
  from npm.
- `verify-links.yml`, `issue-to-post.yml`, `megalinter.yml`: link checks,
  issue-to-post conversion and MegaLinter.

[^readme]: README.md, "Blog-network mode".
[^publish]: src/publish.ts, `ADAPTERS` and `main()`.
[^types]: src/types.ts, `Adapter` and `PostMap`.
