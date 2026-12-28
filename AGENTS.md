# publish-everywhere

Write a Markdown article once, publish it to 30+ platforms, and build a static
Hugo blog from the same source. TypeScript on Node 22+ with pnpm.

Knowledge notes: read [okf/index.md](okf/index.md) first (architecture, commands, decisions). Follow OKF v0.3. Update supported facts in place. Preserve provenance and verification history; use OKF deprecation with a successor when retiring or moving a concept. Never create or append to `log.md`.

## Layout

- `content/posts/` holds the Markdown source of truth for posts.
- `src/publish.ts` is the orchestrator. It loads posts and fans out to adapters.
- `src/adapters/` has one file per platform. The interface is in `src/types.ts`.
- `src/sources/astro-blogs.ts` reads the sibling `../oriz-blog-*` Astro blogs.
- `src/utils/` has retry, hash, state, markdown and logger helpers.
- `.postmap.json` is the per-post publish state. CI commits it back.
- `hugo.yaml`, `layouts/`, `assets/`, `themes/PaperMod` (submodule) build the site.
- `archive/contentsync-posts/` holds posts merged from the old ContentSync repo.

## Commands

Install first: `pnpm install --frozen-lockfile`.

| Job | Command | Healthy output |
| --- | --- | --- |
| Lint | `pnpm lint` (`biome check src`) | `Checked 61 files in ...ms. No fixes applied.` and exit 0 |
| Test | `pnpm test` (`vitest run`) | `Test Files  12 passed (12)` and `Tests  98 passed (98)` |
| Build | `pnpm build` (`tsc`) | No output after `> tsc`, exit 0 |
| Publish | `pnpm start` | Logs per platform; skips platforms without credentials |
| Site | `pnpm deploy` (`hugo --minify`) | Needs Hugo extended 0.138 or newer |

Other scripts: `pnpm verify-env`, `pnpm verify-links`, `pnpm seed`,
`pnpm format`, `pnpm test:coverage`.

`pnpm start -- --dry-run` publishes nothing. `--force` re-publishes. The
blog-network source is `pnpm start -- --source=astro-blogs`.

CI (`.github/workflows/ci.yml`) runs lint, test and build on every push and PR.

## Constraints

- Never commit real credentials. Every platform key is an env var listed in
  `.env.example`. GitHub Actions secrets feed `publish-sync.yml`.
- Keep adapters idempotent and retry-safe. Use `.postmap.json` state and
  `src/utils/retry.ts`. One failing platform must not stop the others.
- New adapter: add `src/adapters/<name>.ts`, register it in the `ADAPTERS`
  list in `src/publish.ts`, and document its env vars in `.env.example`.
- Only adapters with deterministic logic get unit tests. The coverage list is
  in `vitest.config.ts`.
- Biome config (`biome.json`) wins: 2-space indent, line width 100.
- On a Windows checkout with `core.autocrlf=true`, `pnpm lint` reports format
  errors for CRLF line endings. CI on Linux uses LF. Do not reformat files
  just for this. [LIKELY]
- This repo is public. Keep private paths, hosts and emails out of commits.
- Default branch is `main`. Branch only for a PR.
