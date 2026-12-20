# TRXd frontend

The frontend is a static SvelteKit app. Run the commands below from `frontend/`.

## Local development

Run `npm run dev` to start Vite. Its `/api` proxy targets `http://localhost:1337`.
Run `npm run build` to write the production site to `build/` and `npm run preview` to serve that build locally.

The build reads branding from `static/site-content.json`. It includes the SVGs for the countries listed in `src/lib/data/countries.json`. The deployment editor loads Monaco and its YAML support when you open the relevant form panel.

## Event home

Edit `static/site-content.json` and rebuild to change the homepage. With `features.noLandingPage` enabled, opening `/` loads the same assets as `/home`. Disable it to keep a separate event landing page.

The main action on `/home` opens the challenges when `home.primaryCtaHref` is empty or points to `/` or `/home`. Other destinations use the configured link and label. A blank `home.heroDescription` falls back to `brand.heroSubtitle`.

The schedule, duration and format use the event text in `home`. Leave a value empty to hide it. Keep the public schedule in sync with the event settings. The clock uses the API start and end times and can be hidden with `features.hideCountdown`. Rules, prizes and sponsors load only when configured.

## Account access

Set `auth.supportEmail` in `static/site-content.json` to show a public support address on the password recovery page. If it is empty, the page uses `brand.discordUrl` when configured. With both fields empty, players can copy a generic request to send privately. Rebuild the frontend after changing the file.

If event information is unavailable, choose **Retry** to load it again. A challenge link keeps its destination through sign-in and team setup.

## Challenges

Press **/** to search by name, category or tag. **Escape** clears the search. Search results temporarily expand matching categories. Clearing the filters restores your collapsed categories. The progress meter tracks the full board.

Use the bookmark button on a card or in its dialog to add it to **Saved**. Bookmarks stay in this browser, scoped to the current account and event start time. **Copy challenge link** copies a direct link to that challenge.

The catalog refreshes once a minute while the tab is active. Scheduled updates stop when the event ends. Use **Refresh challenges** at any time. When an instance expires, the catalog checks its status once. If the server is still releasing the slot, use **Check status**. Confirming **Stop instance** disconnects everyone using it.

Use **Manage challenges** to arrange challenges within each category. Drag a handle or focus it and press **Alt + Up** or **Alt + Down**. Select the **Disable automatic sorting by points** checkbox to show the custom order to players. You can prepare a custom order while automatic sorting is still active.

The challenge grid preserves the order returned by the API. Player responses omit `sort_order`. Filtering narrows each group without changing the order of the remaining categories. Both `?id=` and `?challenge=` links open the corresponding challenge dialog.

## Scoreboard

The standings use the official paginated scores. The history chart covers the leaders returned by the graph endpoint. Select a name to isolate its line and see solves and first bloods. Hover to preview a time, or tap, drag or use the arrow keys to hold it. **Replay** animates the selected time range. **End** and **Escape** return to the latest scores.

During scheduled events the standings refresh every 30 seconds in the foreground. History refreshes once a minute while in view. **Refresh scores** updates both panels at any time. The table keeps its current ranks during page changes and refreshes. History uses current challenge values, so consult the standings for official positions and ties.

Use **Hide legend** to give the plot more room. The chart panel keeps its height so the standings stay in place.

## Team and player profiles

Open **View team** or **View profile** from the account menu. **Copy profile link** uses the profile ID so the link opens the same team or player for another visitor.

The small chart tracks solves over time. Hover, touch or use the arrow keys to inspect a solve. **Home** goes to the first solve and **End** returns to the latest. Select a category or a teammate's solve count to filter the **Solves** tab. Category and member filters can be combined.

The player overview and solve list use the same personal results. First bloods appear when reported. Otherwise the third stat counts categories with at least one solve. The team roster only shows individual counts when results identify the solver or the team has no solves.

## Player settings

Open **Settings** from the account menu to change your display name and nationality. The avatar previews your new name as you type. **Save changes** and **Change password** work independently.

In team events, **Team** also lets you edit the team profile, copy an invite link or change the shared password. If you have no team, you can join or create one here.

In **Appearance**, choose **Light**, **Dark** or **System** and select **Apply changes**. The preference stays in this browser. **System** follows changes to your device theme.

## Admin dashboard

**Overview** shows released challenges, players, correct submissions and active instances. Open a card to go to its management page when your role has access. On narrow screens, use the menu above the page title to switch sections.

Authors and admins can manage **Categories** and **Challenges**. Select multiple challenges to toggle their visibility from the bar at the bottom of the screen.

Drag a challenge by its handle within a category, or focus the handle and press **Alt + Up** or **Alt + Down**. Admins can choose whether players see the custom order or automatic points order.

**Create challenge** and **Edit challenge** keep a single draft across Metadata, Flags, Deployment and Attachments. Save from any tab. New files upload on save. Deleting an existing attachment takes effect as soon as you confirm.

The editor warns before leaving an unsaved draft. If only part of a save succeeds, retry on the same page. The editor remembers the created challenge, confirmed metadata and successful flag changes until you leave the page.

## Admin lists

**Manage teams** and **Manage users** open with a paginated directory. Search by **Name** or **Email**. Clear the query or press **Escape** to return to the same page. In solo mode, search for a player before changing their role or resetting their password.

**Instances** shows each container's connection details and remaining time. **Submissions** distinguishes correct, incorrect, repeated and invalid attempts. Use the eye button to expand a Docker ID or submitted flag. Stopping an instance or deleting a submission requires confirmation.

**Refresh** updates the current page or search and keeps the existing rows visible while loading.

The dashboard and instance list reuse the same response for up to 30 seconds. **Refresh** bypasses this cache. Instance lists and long search results are paginated in the browser.

## Admin configuration

Open **Admin** > **Configuration** to edit platform settings. The event preview reflects your draft registration and team mode. Changing **Single User Mode** restarts the server when saved.

Select **Unlimited** for the instance limit to save `-1`. A limit of `0` prevents new instances.

**Save changes** and **Discard** apply across all categories. **Refresh** loads the latest server values while keeping your pending edits. If a field needs attention, select its name in the action bar to open that category. After a partial save, retrying sends only the remaining changes.

## Frontend checks

The browser tests use the production build and mock API responses, so they can run without the backend.

```sh
npm run check
npm run test:run -- --maxWorkers=1
npm run build
npm run test:browser
```

By default, Playwright uses its own Chromium. To use an existing browser, set `CHROMIUM_PATH` to its executable when running `npm run test:browser`.

## Measuring the production bundle

After building, run the following command to compare the entry pages and two common interactions.

```sh
TRXD_BUNDLE_REPORT=1 npm run test:browser -- --workers=1 --grep 'initial bundle'
```

Set `TRXD_BUNDLE_REPORT=files` to include individual files. The test counts local JS and CSS requests in Chromium, including module preloads. Each page starts with a fresh document and the HTTP cache disabled. The `open-challenge` and `to-scoreboard` rows count only the extra files loaded during navigation from the catalog. Sizes use the build files and estimate gzip level 6 separately for each response. They exclude HTML, images, API data and headers.

The grouping rules in `scripts/client-chunks.ts` keep the framework and shared navigation together across routes. The catalog UI stays separate from its API client so the dashboard can load statistics without pulling in the challenge grid. Use the report to check both request counts and transferred bytes when changing these groups.
