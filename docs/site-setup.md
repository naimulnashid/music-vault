# Landing Page Setup (apps/site)

The landing page, live at <https://music-vault-site.vercel.app/>, is a single static page built
with [Astro](https://astro.build). It explains what Music Vault is and sends visitors to the setup
guides and the repository. It is separate from the web app: every web app deployment is someone's
private player, so its home page cannot be a public page.

It makes no third-party requests: the font is self-hosted, the
screenshots are the README's own (`docs/screenshots/`, imported at build time), and there is no
analytics. The page itself needs almost no JavaScript: closing the phone menu after a link is
chosen, the light/dark toggle in the header, and the big play button over the tour film; without it, the menu still works, the page follows the system theme with the toggle hidden, and the film shows the browser's own controls.

The Statistics section is the exception. It runs the app's own chart components
(`packages/ui/src/shared/components/StatsCharts.tsx`) on the demo library
(`packages/ui/src/shared/lib/demoLibrary.ts`), so the page can never show charts the app does not have.
They need React and the chart library, about 260 KB compressed (2026-12-22), which load only when the
visitor scrolls near them; outlines of the cards hold the space until then. They are drawn in a shadow
root with the apps' stylesheet, so the page's styles and theirs stay apart
(`apps/site/src/charts/`). Without JavaScript a screenshot stands there instead.

The theme follows the visitor's system setting until they pick one with the toggle. The choice
is saved in the browser (`localStorage`) and applied by a small inline script in `<head>` before
first paint, so a returning visitor never sees the other theme flash. Choosing the theme the
system is already on clears the saved choice.

Phones open the desktop layout, zoomed out to fit (`<meta name="viewport" content="width=1024">`).
The narrow styles are for small desktop windows.

## 1. Run locally

Astro needs Node 22.12 or later.

```sh
npm install
npm run site:dev      # http://localhost:4321, with hot reload
npm run site:build    # static output in apps/site/dist
npm run site:check    # type-check the .astro files
npx astro preview --root apps/site   # serve the built site on http://localhost:4321
```

No environment variables are needed.

## 2. Deploy to Vercel

The site is its own Vercel project, next to the web app's.

1. In Vercel, **Add New → Project** and import the repository.
2. **Root Directory**: `apps/site`. Leave "Include files outside the root directory" **on**: the
   build reads `docs/screenshots/`, `docs/social-preview.png`, the web app's icons and
   `packages/ui/src/onyx/onyx.css`.
3. Framework preset: Astro (auto-detected). Keep the default build command and output directory.
4. No environment variables. Deploy.
5. Pick the address under **Settings → Domains** (a free `your-project.vercel.app` name or a
   custom domain).

The page never names its own address in the code. Canonical and social-card URLs come from
`VERCEL_PROJECT_PRODUCTION_URL`, which Vercel sets on every build, so preview deployments also
point their cards at the production site. Locally they fall back to `http://localhost:4321`.

### When it rebuilds

In a monorepo, Vercel can skip a project when a commit leaves its root directory and workspace
dependencies untouched (check **Settings → Build and Deployment → Root Directory**). That check
does not see the screenshots in `docs/screenshots/` or the tokens in `packages/ui`: after changing them, redeploy the site
from the Vercel dashboard, or let the next commit under `apps/site` pick them up.

## 3. Security headers

`apps/site/vercel.json` sets the headers. The Content-Security-Policy comes in two parts that the
browser enforces together:

- Astro writes a `<meta>` policy listing a SHA-256 hash for every inline script and style it
  emits (`security.csp` in `astro.config.mjs`). This is what keeps scripts strict.
- The header adds what a `<meta>` tag cannot carry (`frame-ancestors`) and limits images, fonts
  and connections to the site itself. Its `'unsafe-inline'` only defers to the hashed `<meta>`
  policy; with both enforced, an inline script runs only if its hash is listed.

Avoid `style="…"` attributes in the markup: the hashed policy blocks them. Use a class.

## 4. Editing the content

| What | Where |
|---|---|
| Section text | `apps/site/src/components/*.astro`, one file per section |
| Links to the repository and its docs | `apps/site/src/lib/site.ts` |
| Colours, type, spacing | Onyx's tokens, from the apps' own copy in `packages/ui/src/onyx/onyx.css`; `apps/site/src/styles/global.css` holds the page's layout and uses only those tokens |
| Tour film | `Tour.astro` plays `apps/site/src/assets/tour/` (1080p, captions, poster). Self-hosted, so the page still makes no third-party requests; only the poster loads until it is played. If its length changes, change it in `Tour.astro` and the README |
| Live charts | `apps/site/src/charts/LiveCharts.tsx`, which ranges and rankings show; `charts.css` lists the components Tailwind scans |
| Name and icons of the installed page | `apps/site/src/pages/manifest.webmanifest.ts` (icons from `apps/web/public/icons`) |
| Title, description, social card | `apps/site/src/layouts/Base.astro` and `SITE` in `site.ts` |
| Screenshots | `docs/screenshots/`, regenerated by `npm run demo:shots -w music-vault-web` and `npm run android:demo-shots` |

The version in the footer is read from the root `package.json`, so a release bump updates it.
Keep every claim on the page in step with the README: the page links to the README's own guides
and should never promise more than they do.
