# TRXd frontend

The frontend is a static SvelteKit app. Run the commands below from `frontend/`.

## Local development

Run `npm run dev` to start Vite. Its `/api` proxy targets `http://localhost:1337`.
Run `npm run build` to write the production site to `build/` and `npm run preview` to serve that build locally.

The build reads branding from `static/site-content.json`. It includes the SVGs for the countries listed in `src/lib/data/countries.json`. The deployment editor loads Monaco and its YAML support when you open the relevant form panel.

## Challenge order

Use **Manage challenges** to arrange challenges within each category. Drag a handle or focus it and press **Alt + Up** or **Alt + Down**. Select the **Disable automatic sorting by points** checkbox to show the custom order to players. You can prepare a custom order while automatic sorting is still active.

The challenge grid preserves the order returned by the API. Player responses omit `sort_order`. Filtering narrows each group without changing the order of the remaining categories. Both `?id=` and `?challenge=` links open the corresponding challenge dialog.

## Scoreboard

The standings use the official paginated scores. The history chart covers the leaders returned by the graph endpoint. Select a name to isolate its line and see solves and first bloods. Hover to preview a time, or tap, drag or use the arrow keys to hold it. **Replay** animates the selected time range. **End** and **Escape** return to the latest scores.

Scores refresh every 30 seconds in the foreground during scheduled events. Manual refresh remains available outside that window. The table keeps its current ranks during page changes and refreshes.

## Frontend checks

The browser tests use the production build and mock API responses, so they can run without the backend.

```sh
npm run check
npm run test:run -- --maxWorkers=1
npm run build
npm run test:browser
```

By default, Playwright uses its own Chromium. To use an existing browser, set `CHROMIUM_PATH` to its executable when running `npm run test:browser`.
