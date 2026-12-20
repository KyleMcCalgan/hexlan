# GitHub Pages Deployment

> **Maturity:** Planning baseline v0.1 · **Area:** Platforms · **Phases:** 1, 6 · **Last reviewed:** 2026-12-20

## Purpose

Deploy the PWA to GitHub Pages correctly, accounting for sub-path hosting and the lack of SPA fallback (F-14).

## Hosting facts and constraints

- Project sites are served at `https://<user>.github.io/<repo>/` (a **sub-path**) unless a custom domain is used. Free for public repositories; private-repository Pages needs a paid plan.
- Pages serves static files over HTTPS (required for service workers and camera). It supports no custom HTTP headers and no server-side rewrites. A request for an unknown path returns `404.html` and not `index.html`.
- Therefore: **no URL routing** ([layout-and-navigation](../05-interface-and-design/layout-and-navigation.md)); one `index.html` is the entry point; a `404.html` that redirects to the base is optional.
- Repository visibility, the repo name and the account name become part of the URL and of the **PWA scope**. Renaming later breaks installed apps (their `start_url` changes). Decided so far: the repository is public (D-031) and uses the codename (D-032). The final name is Q-23; until it is chosen treat the repo name and URL as disposable and do not promote the URL, because a rename means re-installing the PWA. A custom domain avoids this and is cheap insurance.

## Build configuration

| Setting | Value |
|---|---|
| Vite `base` | `/<repo>/` from `VITE_BASE` (CI); `./` for Android |
| Manifest `start_url`, `scope`, `id` | relative to the base |
| Service worker scope | the base path |
| Asset references | always relative or through Vite's base-aware imports; never root-absolute `/img.png` |
| `.nojekyll` | Included so folders starting with `_` are served |
| Caching | Pages sends short cache headers; the service worker is the real cache |

## Workflow (GitHub Actions)

```mermaid
flowchart LR
    P[Push to main] --> L[Lint, typecheck, unit tests]
    L --> B[build:web with VITE_BASE]
    B --> T[Offline smoke test with Playwright]
    T --> U[upload-pages-artifact]
    U --> D[deploy-pages]
```

Use the official `actions/configure-pages`, `upload-pages-artifact` and `deploy-pages` actions with the `pages: write` and `id-token: write` permissions on the deploy job only, and the **github-pages** environment with a protection rule (deploy from `main` and tags only). Pin actions by SHA.

## Environments

| Environment | URL | Trigger |
|---|---|---|
| Production | Pages root | Tag `v*` (release) |
| Preview (optional) | A second repo or `/preview/` folder on a separate Pages deployment | PRs, if wanted |

Using the same URL for production and testing is discouraged: a broken deploy reaches players' installed apps at their next online visit. A manual "promote" step from preview to production is RECOMMENDED once the app has real users.

## Rollback

Re-run the deploy workflow for the previous tag; installed PWAs fetch the older service worker and will prompt to "update" to the older build; the protocol version rules keep versions compatible within a major. Keep the last 3 release builds as artefacts.

## Custom domain (optional)

Add a `CNAME` file, DNS records and enable HTTPS enforcement. Changing the domain changes the origin: **IndexedDB data and installed apps do not follow**. Decide before launch.

## Limits

Soft limits: 1 GB site size, 100 GB/month bandwidth, 10 builds/hour; the app is a few hundred KB to a few MB (budget in [performance-budgets](../09-testing-and-quality/performance-budgets.md)).

## Testing and Validation

CI deploys a preview artefact; a smoke test loads the built site from a sub-path static server (`/<repo>/`) to catch root-absolute URLs; a manual post-deploy checklist (install, offline launch) in [release-and-update-process](release-and-update-process.md).

## Related Documents

[pwa-overview](pwa-overview.md) · [service-worker-and-offline](service-worker-and-offline.md) · [ci-cd](../10-development-and-workflow/ci-cd.md)
