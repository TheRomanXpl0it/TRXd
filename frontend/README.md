# TRXd frontend

The frontend is a static SvelteKit app. Run the commands below from `frontend/`.

## Local development

Run `npm run dev` to start Vite. Its `/api` proxy targets `http://localhost:1337`.
Run `npm run build` to write the production site to `build/` and `npm run preview` to serve that build locally.

The build takes its default branding from `static/site-content.json`. An exported `theme.js` can override those defaults before the first paint. The static app loads country flags as individual SVGs when needed. The standalone Studio preview embeds its sample flags so it works offline. The deployment editor loads Monaco and its YAML support when you open the relevant form panel.

## TRXd Studio

Build the player site and its offline editor together.

```sh
npm run build
npm run studio
```

Open `studio-build/index.html` in your browser. Start a draft or import a Studio JSON profile, a legacy `site-content.json` or a ZIP exported by Studio. Preview branding, colors, homepage layouts and content with sample data. The live schedule, registration, scoring and team mode stay under **Admin** > **Configuration**.

Use the profile name in the top bar to switch, duplicate or create profiles. In **Home**, choose Pixel Rome, Minimal, Terminal or Banner. Use the page selector above the preview to see the landing page, sign-in screen, challenges and scoreboard. The device controls simulate a desktop, tablet or phone.

Images are processed locally. Studio rasterizes SVG uploads, scales down large images and accepts up to 5 MiB per file and 24 MiB of converted images per profile. Paths to custom files on your server can be deployed, but the offline preview can only display uploaded images and the built-in logo and favicon.

Drafts stay in this browser. Export a JSON profile to keep a portable backup with uploaded images. Export a ZIP to deploy. Studio never publishes changes directly. All exported content is public.

### Training platforms

Choose **New training platform** from the profile menu to start a separate practice site. To reuse an existing design, select **Brand** > **Training**. The homepage and landing page omit the details row entirely.

Training hides the event schedule, duration, countdown and prizes. Switching back to **CTF event** restores them. These values remain in the public export, so remove any private details before publishing. The server still enforces its configured registration, access and submission windows.

For JSON profiles, set `features.trainingMode` to `true`. Profiles without this flag keep the CTF layout.

### Deploy a profile

Extract the ZIP over a **clean copy of the exact player build used by Studio**, keeping `_app/` and the other original files. The ZIP supplies `index.html`, `theme.js`, `site-content.json` and any uploaded files under `branding/`. You can switch events without recompiling. After a new player build, run `npm run studio` again, import the saved profile or ZIP and export again. The old HTML refers to the previous build's hashed assets.

For command-line deployment, run one of these alternatives after building.

```sh
npm run customize -- my-ctf
npm run customize -- ./event.json
npm run customize -- ./branding.zip --out ./my-export
```

The first command reads `events/my-ctf/event.json`. Relative image paths in JSON resolve inside the profile directory. Paths starting with `/` refer to existing site assets, except for `/branding/`, which is reserved for exported images. Keep that folder next to an exported `site-content.json` when using the CLI. The CLI writes to `branding-export/` by default, leaving `build/` unchanged. Use a fresh destination if you edited a previous export.

### Docker Compose

For a Studio-compatible Docker image, keep the image's own `index.html` and `_app/`. This works even when Docker compiled the same version independently. In a Compose override next to `compose.yml`, add individual read-only mounts. Omit the final mount if the export has no `branding/` directory.

```yaml
services:
  app:
    volumes:
      - ./frontend/branding-export/theme.js:/app/frontend/theme.js:ro
      - ./frontend/branding-export/site-content.json:/app/frontend/site-content.json:ro
      - ./frontend/branding-export/branding:/app/frontend/branding:ro
```

Recreate the app container after replacing an export so its mounts point at the new files. In this setup `theme.js` sets the title when it runs. If a proxy caches that script, configure revalidation or purge the cached file when switching events.

## Homepage

Use Studio to edit the homepage, or edit `static/site-content.json` and rebuild to set new defaults. With `features.noLandingPage` enabled, opening `/` loads the same assets as `/home`. Disable it to keep a separate landing page.

The main action on `/home` opens the challenges when `home.primaryCtaHref` is empty or points to `/` or `/home`. Other destinations use the configured link and label. A blank `home.heroDescription` falls back to `brand.heroSubtitle`.

In CTF mode the schedule, duration and format use the event text in `home`. Leave a value empty to hide it. Keep the public schedule in sync with the event settings. The clock uses the API start and end times and can be hidden with `features.hideCountdown`. Rules, prizes and sponsors load only when configured.

## Account access

Set `auth.supportEmail` in the event profile to show a public support address on the password recovery page. If it is empty, the page uses `brand.discordUrl` when configured. With both fields empty, players can copy a generic request to send privately.

The home page and public scoreboard can open while your account and event schedule load. Standings show names and scores first. Profile links appear once the event mode is known. If the lookup fails or stalls for 10 seconds, choose **Retry**. Protected pages wait for account verification.

A challenge link keeps its destination through sign-in and team setup. A team invite also survives sign-in. Opening an invite when you already belong to a team takes you to your current team. Solo events skip team invites.

If signup requires email verification, keep the signup tab open and follow the email link in the same browser profile. The tab remembers your invite or challenge for up to 30 minutes. If you verify on another device or close the tab, reopen the original link after signing in.

After a connection loss, the app retries a failed startup and refreshes active queries when you reconnect. Flag submissions stay manual. If sign-out fails or times out, select **Retry sign-out** before leaving a shared device.

## Challenges

Press **/** to search by name, category or tag. **Escape** clears the search. Search results temporarily expand matching categories. Clearing the filters restores your collapsed categories. The progress meter tracks the full board.

The Game of Life background pauses in hidden tabs. Enable reduced motion on your device to keep it still on Challenges and Scoreboard.

Use the bookmark button on a card or in its dialog to add it to **Saved**. Bookmarks stay in this browser, scoped to the current account and event start time. **Copy challenge link** copies a direct link to that challenge.

Open **Solves** in a challenge to see the earliest solve first. For more than 20 solves, use the arrows or select a range to jump to a page. If a refresh fails, the last loaded results remain available.

An outlined red drop means first blood is available. Gold, silver and bronze cards show first, second and third blood. New solves are checked automatically. Open **Solves** to verify older results when the challenge list lacks an exact place. This browser remembers verified second and third places for the current team and event. Other solved cards stay green.

Authors and admins can use **Check flag** to compare exact text against saved flags without recording a submission. If a regular expression might match, use **Review flags** to inspect the rule in the editor. In team mode, join or create a team before starting an instance.

Solo registration normally sets up your individual entry automatically. If it is missing, choose **Retry** on the Challenges page to refresh your account. Contact the organizers if access is still unavailable.

The catalog refreshes once a minute while the tab is active. Scheduled updates stop when the event ends. Use **Refresh challenges** at any time. When an instance expires, the catalog checks its status once. If the server is still releasing the slot, use **Check status**. Confirming **Stop instance** disconnects everyone using it.

Use **Manage challenges** to arrange challenges within each category. Drag a handle or focus it and press **Alt + Up** or **Alt + Down**. Select the **Disable automatic sorting by points** checkbox to show the custom order to players. You can prepare a custom order while automatic sorting is still active.

The challenge grid preserves the order returned by the API. Player responses omit `sort_order`. Filtering narrows each group without changing the order of the remaining categories. Both `?id=` and `?challenge=` links open the corresponding challenge dialog.

## Scoreboard

The standings use the official paginated scores. The history chart covers the leaders returned by the graph endpoint. Select a name to isolate its line and see solves and first bloods. Hover to preview a time, or tap, drag or use the arrow keys to hold it. **Replay** animates the selected time range. **End** and **Escape** return to the latest scores.

During scheduled events the standings refresh every 30 seconds in the foreground. History refreshes once a minute while in view. **Refresh scores** updates both panels at any time. The table keeps its current ranks during page changes and refreshes. History uses current challenge values, so consult the standings for official positions and ties. A category badge means the player or team has solved every visible challenge in that category.

Use **Hide legend** to give the plot more room. The chart panel keeps its height so the standings stay in place.

## Team and player profiles

Open **View team** or **View profile** from the account menu. **Copy profile link** uses the profile ID so the link opens the same team or player for another visitor.

The small chart tracks solves over time. Hover, touch or use the arrow keys to inspect a solve. **Home** goes to the first solve and **End** returns to the latest. Select a category or a teammate's solve count to filter the **Solves** tab. Category and member filters can be combined. Sorting and filtering apply to the full history and return you to the first page of 20 results.

The player overview and solve list use the same personal results. First bloods appear when reported. Otherwise the third stat counts categories with at least one solve. The team roster only shows individual counts when results identify the solver or the team has no solves.

## Player settings

Open **Settings** from the account menu to change your display name and nationality. The avatar previews your new name as you type. **Save changes** and **Change password** work independently.

In team events, **Team** also lets you edit the team profile, copy an invite link or change the shared password. If you have no team, you can join or create one here.

In **Appearance**, choose **Light**, **Dark** or **System** and select **Apply changes**. The preference stays in this browser. **System** follows changes to your device theme.

## Admin dashboard

**Overview** shows released challenges, players, correct submissions and active instances. Open a card to go to its management page when your role has access. On narrow screens, use the menu above the page title to switch sections.

Authors and admins can manage **Categories** and **Challenges**. Select multiple challenges to toggle their visibility from the bar at the bottom of the screen.

Drag a challenge by its handle within a category, or focus the handle and press **Alt + Up** or **Alt + Down**. Click the handle to set its position across all categories. Moving a challenge keeps its category and shifts the intervening positions. Each category appears at the position of its first challenge. Admins can choose whether players see the custom order or automatic points order.

**Create challenge** and **Edit challenge** keep a single draft across Metadata, Flags, Deployment and Attachments. Save from any tab. New files upload on save. Deleting an existing attachment takes effect as soon as you confirm.

Separate authors with commas. The editor keeps the first occurrence of each name or tag in its list. Public and author-only tags are independent. Allow up to 64 characters per author and 32 per tag. Category names also have a 32-character limit.

In **Deployment**, clear a CPU, memory or lifetime limit or enter zero to use the event default. Reopening the editor shows the effective limits. Each environment variable needs a unique name and may have an empty value.

Editing a flag or its **Regex** setting updates the existing flag in place. **Hash domain** is available for all deployment types, including static challenges. For TCP with a hash domain and no explicit port, players see a TLS connection command on port 443.

The editor warns before leaving an unsaved draft. If only part of a save succeeds, retry on the same page. The editor remembers the created challenge, confirmed metadata and successful flag changes until you leave the page.

## Admin lists

Authors can search **Users** and **Teams** and inspect **Instances** and **Submissions**. Only admins can change roles, reset other accounts' passwords, stop instances from the dashboard, delete submissions or open **Configuration**. Solo mode combines the directories under **Users**.

**Manage teams** and **Manage users** open with a paginated directory. Search by **Name** or **Email**. Clear the query or press **Escape** to return to the same page. In solo mode, search for a player before changing their role or resetting their password.

**Instances** shows each container's connection details and remaining time. **Submissions** lists correct and incorrect attempts. A repeat solve refreshes the player's challenge board without adding a submission. Use the eye button to expand a Docker ID or submitted flag. Stopping an instance or deleting a submission requires confirmation.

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
npm run check:studio
npm run test:run -- --maxWorkers=1
npm run build
npm run test:browser
npm run studio
npm run test:studio
```

By default, Playwright uses its own Chromium. To use an existing browser, set `CHROMIUM_PATH` to its executable when running `npm run test:browser`.

## Measuring the production bundle

After building, run the following command to compare the entry pages and two common interactions.

```sh
TRXD_BUNDLE_REPORT=1 npm run test:browser -- --workers=1 --grep 'initial bundle'
```

Set `TRXD_BUNDLE_REPORT=files` to include individual files. The test counts local JS and CSS requests in Chromium, including module preloads. Each page starts with a fresh document and the HTTP cache disabled. The `open-challenge` and `to-scoreboard` rows count only the extra files loaded during navigation from the catalog. Sizes use the build files and estimate gzip level 6 separately for each response. They exclude HTML, images, API data and headers.

The grouping rules in `scripts/client-chunks.ts` keep the framework and shared navigation together across routes. The catalog UI stays separate from its API client so the dashboard can load statistics without pulling in the challenge grid. Use the report to check both request counts and transferred bytes when changing these groups.
