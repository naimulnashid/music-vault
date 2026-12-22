# @musicvault/ui

The interface the web and Windows apps share. It has no build step: each app compiles the source.

| Folder | Holds |
| --- | --- |
| `src/shared/` | The screens, dialogs, controls, hooks, small stores and helpers both apps use: one copy, edited once |
| `src/onyx/` | Tokens and components copied from the Onyx design system |
| `src/theme.css` | The stylesheet both apps import |
| `src/*.ts(x)` | What `@musicvault/ui` itself exports: charts, the list headers and sorting |

Neither the stylesheet nor the package tells Tailwind what to scan: each app's own entry stylesheet
has the `@source` line for it.

## How `shared/` works

Some modules have to differ, because one app talks to a browser and the other to Tauri: covers
(`components/AlbumArt`), the player and library stores, downloads, uploads. Each app keeps its own
version at the same path under its `src/`, and shared code imports it by that path:

| Import | Means |
| --- | --- |
| `@shared/components/Sidebar` | The shared copy, from either app |
| `@app/store/libraryStore` | The importing app's own module |

So a module that shared code imports with `@app/` must exist in **both** apps, with the same exports.
The aliases are set in four places: `tsconfig.json` and `vitest.config.ts` in `apps/web`,
`tsconfig.app.json` and `vite.config.ts` in `apps/desktop`.

`shared/` is typechecked twice, once by each app (`npm run web:typecheck`, `desktop:typecheck`),
which is what catches a missing `@app/` module; this package's own typecheck leaves it out. Its
tests run with the web app's (`npm run web:test`) and its lint is `npm run ui:lint`.

The landing page draws `StatsCharts.tsx` on `demoLibrary.ts` too, so those two, and what they import,
must not import anything from `@app/`.
