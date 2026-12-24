# publish-everywhere

> Write a Markdown article once; publish it to 30+ platforms and generate a fast static blog from the same source.

[![License: MIT](https://img.shields.io/badge/License-MIT-green?style=flat-square)](./LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/chirag127/publish-everywhere?style=flat-square&logo=github)](https://github.com/chirag127/publish-everywhere/stargazers)
[![Last commit](https://img.shields.io/github/last-commit/chirag127/publish-everywhere?style=flat-square)](https://github.com/chirag127/publish-everywhere/commits)
[![CI](https://img.shields.io/github/actions/workflow/status/chirag127/publish-everywhere/ci.yml?style=flat-square&label=CI)](https://github.com/chirag127/publish-everywhere/actions)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
![Node.js](https://img.shields.io/badge/Node.js-%E2%89%A522-339933?style=flat-square&logo=nodedotjs&logoColor=white)

## What it is / why it exists

Cross-posting a single article to Dev.to, Hashnode, Medium, Mastodon, Bluesky, Telegram, and dozens more is tedious and error-prone — you lose SEO credit, duplicate posts on re-runs, and give up when one API times out. publish-everywhere is a resilient, idempotent, multi-channel distribution engine: keep one Markdown source of truth, fan it out to 30+ platform adapters, set canonical URLs automatically, and never double-post. The same content also builds a fast static Hugo blog.

## Links

- **Live site:** https://publish-everywhere.oriz.in
- **Repository:** https://github.com/chirag127/publish-everywhere

> ⭐ If this is useful, please star the repo — it helps others find it.

## Architecture / data flow

```mermaid
flowchart TB
    subgraph Source
        M[content/posts/*.md<br/>single source of truth]
        B[../oriz-blog-*/<br/>Astro blog network]
    end
    M --> P[publish.ts orchestrator]
    B -->|--source=astro-blogs| P
    P --> R[retry + backoff<br/>utils/retry.ts]
    R --> AD{{30+ adapters<br/>src/adapters/}}
    AD --> X1[Dev.to · Hashnode · Medium]
    AD --> X2[Mastodon · Bluesky · Threads · X]
    AD --> X3[Telegram · Discord · Reddit]
    AD --> X4[GitLab · Codeberg · Gist · ...]
    P <--> S[(.postmap.json<br/>idempotent state)]
    M --> H[Hugo build<br/>PaperMod theme] --> W[publish-everywhere.oriz.in]
```

## Features

- **Single-source Markdown** in `content/posts/` is the one source of truth.
- **Fan-out publish** to 30+ platform adapters (`src/adapters/`): Dev.to, Hashnode, Medium, Blogger, WordPress, Notion, Reddit, Bluesky, Mastodon, Threads, Twitter/X, LinkedIn, Telegram, Discord, GitLab, Bitbucket, Codeberg, Gist, Telegraph, Write.as, Micro.blog, Tumblr, VK, Weibo, Plurk, Pixnet, LiveJournal, Neocities, Wix, Strapi, EdgeOne, Pastebin, Showwcase, and more.
- **Idempotent** — a per-post state map (`.postmap.json`) prevents duplicate posts across runs.
- **Resilient** — retry with backoff (`src/utils/retry.ts`) on network/API failure; one failing platform doesn't stop the rest.
- **Credential-gated** — only platforms whose credentials are present in `.env` are targeted; the rest are skipped.
- **Canonical-URL aware** — cross-posts point back to the origin so the source keeps SEO credit.
- **Blog-network mode** — ingest the oriz.in Astro blog network instead of `content/posts/`.
- **Static blog** built with Hugo (PaperMod theme).

## Tech stack

- **Language:** TypeScript 5.x on the `tsx` runtime (Node ≥ 22)
- **Static site:** Hugo (extended ≥ 0.138), PaperMod theme
- **Key deps:** axios, googleapis, `@notionhq/client`, `@tryghost/admin-api`, `@hubspot/api-client`, gray-matter, marked, oauth-1.0a, simple-oauth2, winston, dotenv
- **Tooling:** Biome (lint/format), pnpm
- **Automation:** GitHub Actions (publish-sync, hugo-deploy, verify-links, issue-to-post, MegaLinter)

## Repo structure

```
content/posts/        Markdown source of truth
src/
  publish.ts          orchestrator — reads source, fans out to adapters
  adapters/           one file per platform (devto.ts, mastodon.ts, ...)
  sources/            input sources (default posts, astro-blogs.ts)
  utils/              retry/backoff + shared helpers
  types.ts            adapter interface + shared types
  seed-content.ts     seed sample content
  verify-env.ts       report which platform credentials are set
  verify-links.ts     validate published links
layouts/ · assets/ · static/ · themes/   Hugo site
hugo.yaml             Hugo config (baseURL, PaperMod, menus)
.postmap.json         per-post idempotency state
.env.example          documents every platform env var
.github/workflows/    publish-sync · hugo-deploy · verify-links · issue-to-post · ci · megalinter
```

## Screenshots

_Live at [publish-everywhere.oriz.in](https://publish-everywhere.oriz.in). Screenshot placeholder — add `docs/screenshot.png` and reference it here._

## Quick start

```bash
git clone https://github.com/chirag127/publish-everywhere.git
cd publish-everywhere
pnpm install
cp .env.example .env   # fill in the platform API keys you want to target
```

## Usage

```bash
pnpm verify-env      # check which platform credentials are set
pnpm seed            # seed sample content
pnpm start           # publish content/posts/ to all configured platforms
pnpm deploy          # build the static site (hugo --minify)
pnpm verify-links    # validate published links
pnpm lint            # biome check src
pnpm format          # biome format --write src
```

Only platforms whose credentials are present in `.env` or the process environment are targeted; the rest are skipped. `pnpm verify-env` lists configured, missing, and explicitly disabled platforms without displaying values or contacting providers. It checks presence, not whether credentials work, and exits nonzero if no platform is configured or the local file cannot be read.

Already-published posts are recorded in `.postmap.json`. State saves replace the file only after the complete new state is written. Unreadable/corrupted state or failed saves stop publishing instead of silently treating the run as new. After such a failure, reconcile any remote posts with the local state before retrying; local checkpoints cannot roll back remote publishing.

Keep credentials in the ignored `.env`, using `.env.example` as the template. Git ignore rules do not exclude files from filesystem/cloud backups or exported archives; configure those boundaries separately.

### Blog-network mode

Ingest the oriz.in blog network (sibling Astro blogs at `../oriz-blog-<niche>/`) instead of `content/posts/`:

```bash
pnpm start -- --source=astro-blogs      # or: SOURCE=astro-blogs pnpm start
```

- **Scan** — reads `../oriz-blog-*/src/content/blog/*.{md,mdx}` (root overridable via `BLOG_NETWORK_ROOT`). Missing/empty/draft repos are skipped silently.
- **Canonical** — every cross-post sets `canonical_url` back to `https://<niche>-blog.oriz.in/blog/<slug>/`, so the origin keeps SEO credit.
- **Per-niche routing** — configurable via `BLOG_ROUTE_<NICHE>=devto,medium,...`; map lives in `src/sources/astro-blogs.ts`.
- **Idempotent** — state key is `<niche>/<slug>` so identical slugs across blogs never collide in `.postmap.json`.

## Configuration

Every platform is configured via environment variables documented in `.env.example`. Names only — never commit real values.

| Env var | Purpose |
|---|---|
| `DEV_TO_API_KEY` | Dev.to publishing |
| `HASHNODE_TOKEN` | Hashnode publishing |
| `MEDIUM_TOKEN` | Medium publishing |
| `NOTION_TOKEN` | Notion publishing |
| `GHOST_ADMIN_API_KEY` | Ghost publishing |
| `BLUESKY_HANDLE` / `BLUESKY_APP_PASSWORD` | Bluesky auth |
| `MASTODON_TOKEN` | Mastodon publishing |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHANNEL_ID` | Telegram publishing |
| `REDDIT_USERNAME` / `REDDIT_PASSWORD` / `REDDIT_CLIENT_ID` / `REDDIT_CLIENT_SECRET` | Reddit auth |
| `GITLAB_TOKEN` / `BITBUCKET_APP_PASSWORD` / `CODEBERG_TOKEN` | Git host snippets |
| `BLOG_NETWORK_ROOT` | Override Astro blog-network scan root |
| `BLOG_ROUTE_<NICHE>` | Per-niche platform routing override |
| `SOURCE` | Select input source (`posts` default, `astro-blogs`) |

> This is a subset — see `.env.example` for the full, authoritative list of platform credentials.

## Adding a platform

Add `src/adapters/<name>.ts` implementing the adapter interface in `src/types.ts`, wire it into `src/publish.ts`, and document its env var in `.env.example`.

## Part of the oriz family

One of ~80 sites in the [oriz](https://blog.oriz.in) family. publish-everywhere is the engine that fans the oriz blog network out to the wider web. See the blog at [blog.oriz.in](https://blog.oriz.in).

## Cost

Hosting runs **$0 on GitHub Pages**, with optional free mirrors in `hugo-deploy.yml`.

## Contributing

Issues and PRs welcome. New adapters are the most valuable contribution — follow the "Adding a platform" pattern and keep them idempotent and retry-safe.

## Status

Actively used in production for the oriz blog network. Adapter coverage is broad and growing. Conventional commits are the changelog.

## License

[MIT](./LICENSE) © Chirag Singhal

## Author

Chirag Singhal — chirag@oriz.in
