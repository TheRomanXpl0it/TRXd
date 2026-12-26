# Frontend performance profile

## Follow-up on 25 December 2026

Compared with `ac26dc8`, both challenge pages now keep the controls close to the viewport on boards with at least 48 entries. Search, counts and ordering still use the full list. The profile waits for working controls, and reports the number of full cards as `mounted`.

The following measurements are medians of three production runs in headless Chromium at 390 × 844 with a 4× CPU slowdown. Each run used 300 mocked challenges across six expanded categories, local responses and reduced motion. Time starts when the list response finishes and ends on the frame after the first interactive row or card appears. JS heap was sampled after garbage collection.

| Page              | Full controls mounted | Response to usable content |         JS heap |
| ----------------- | --------------------: | -------------------------: | --------------: |
| Admin challenges  |              300 to 7 |            1,849 to 290 ms | 45.3 to 9.1 MiB |
| Player challenges |              300 to 7 |              383 to 122 ms | 17.7 to 6.3 MiB |

With all 300 challenges in one category, clearing a search went from 219 to 51 ms. The [player tests](../browser/challenges.e2e.ts) and [admin tests](../browser/admin-dashboard.e2e.ts) check scrolling, selection and keyboard interaction.

- In separate runs with normal and reduced motion, each with 100 rapid Solves opens and closes, navigating to Teams left zero registered dismissal layers and zero detached dialog roots. The [cleanup regression test](../browser/dialog-cleanup.e2e.ts) checks both after client navigation.
- With 50 teams and 200 points each, scrolling the replay out of view reduced main-thread work from 492 to 28 ms per second. Refreshing this unchanged, completed event went from 20,004 timestamp parses to zero. The [scoreboard tests](../browser/scoreboard.e2e.ts) verify that elapsed time and changed scores still take effect.

## Historical measurements before these fixes

The original profile below used a different build and network simulation. Its timings and recommendations describe that earlier version. All API responses came from local fixtures. Live servers and physical phones will have different costs.

### Memory after closing a challenge

After one warm-up, I repeated the same journey ten times. Each round opened a challenge, showed Solves, closed the dialog, visited Scoreboard and Teams, then returned to Challenges. The page stayed at 1,541 attached elements. After forced garbage collection, the JS heap grew from 10.46 to 13.45 MiB, total DOM nodes rose from 8,124 to 20,108, and event listeners rose from 268 to 298. Another collection after ten idle seconds left the node count unchanged.

Separate five-visit tests isolated the dialog. The table compares each round after the first visit.

| Action                        | Additional DOM nodes per round | Additional listeners per round | Detached dialog roots after five visits |
| ----------------------------- | -----------------------------: | -----------------------------: | --------------------------------------: |
| Scoreboard and back           |                              2 |                              0 |                                       0 |
| Teams and back                |                              2 |                              0 |                                       0 |
| Open Details and press Escape |                            315 |                              3 |                                       5 |
| Open Solves and press Escape  |                          1,195 |                              3 |                                       5 |
| Open Solves and click Close   |                          1,203 |                              3 |                                       5 |

Using native DOM clicks also retained five dialog roots. Document-level listener counts stayed flat in the dialog tests. Inspect the references keeping [ChallengeModal](../../src/lib/components/challenges/ChallengeModal.svelte) and [dialog content](../../src/lib/components/ui/dialog/dialog-content.svelte) alive after [the selected ID is cleared](../../src/routes/challenges/+page.svelte). The test confirms short-term retention. It does not identify the owning reference or prove indefinite growth.

### Loading

Median of five navigations per case. A fresh browser context starts cold. A second full navigation reuses cached immutable files. The useful content time takes the later of first contentful paint and the frame after the target appears. Targets were the home heading, password field, first challenge card, or first standings row with the score graph drawn.

| Page                 | Desktop cold | Mobile cold | Mobile cached | Mobile cold JS heap | JS and CSS, gzip |
| -------------------- | -----------: | ----------: | ------------: | ------------------: | ---------------: |
| Home                 |       124 ms |      736 ms |        584 ms |            3.26 MiB |          165 KiB |
| Sign in              |       172 ms |      720 ms |        516 ms |            3.26 MiB |          168 KiB |
| Challenges, 60 cards |       180 ms |    1,132 ms |        803 ms |            7.42 MiB |          199 KiB |
| Scoreboard, 10 lines |       303 ms |    1,263 ms |        848 ms |            6.99 MiB |          226 KiB |

- On simulated mobile the challenge list request started at 852 ms. The standings and graph requests started at 928 and 930 ms. Event info had already returned around 145 ms. The board requests spent about 65 ms on the simulated network. Moving data requests earlier in page loading is worth testing. Keep account checks in front of protected requests.
- Adding 900 ms to the account lookup on desktop left Home and Scoreboard visible at 124 and 180 ms respectively. Challenges waited for the account and took 1,024 ms. Every measured navigation requested account info exactly once.
- The shared layout and framework cost about 123 KiB compressed together. The country flag module adds 50 KiB on the scoreboard. Markdown loads when a challenge opens. The deployment editor adds 657 KiB only when opened.

### Large challenge lists

The [challenge page](../../src/routes/challenges/+page.svelte) renders every matching card. The following mobile measurements use a single input event, then wait two animation frames to allow the result to render.

| Cards | Cold useful content | After list response | HTML elements |   JS heap | Narrow to one card | Clear search |
| ----: | ------------------: | ------------------: | ------------: | --------: | -----------------: | -----------: |
|    60 |            1,132 ms |              237 ms |         1,533 |  7.42 MiB |              32 ms |       179 ms |
|   300 |            1,440 ms |              597 ms |         6,717 | 17.56 MiB |              37 ms |       444 ms |

The extra 240 cards added only 2.8 KiB to this repetitive compressed fixture. Clearing search on the large board spent 225 ms running scripts and 159 ms recalculating styles and laying out the page. A temporary browser style using `content-visibility: auto` reduced layout work to 20 ms and elapsed time to 255 ms on simulated mobile. Desktop elapsed time rose from 146 to 182 ms in the same experiment. Test rendering fewer offscreen cards first, keeping keyboard focus, direct links and search across the full list.

### Scrolling and replay

Median of three two-second runs per condition. Frame rates count browser animation callbacks, which are a proxy for smoothness. The [Game of Life simulation](../../src/lib/components/ui/PixelBackground.svelte) deliberately updates eight times a second. The frame gaps below are the 95th percentile, so 95% of observed intervals were at or below that time.

| Activity                    | Normal motion | Reduced motion | Normal frame gap | Reduced frame gap |
| --------------------------- | ------------: | -------------: | ---------------: | ----------------: |
| Scroll 60 cards on desktop  |        60 fps |         60 fps |          16.8 ms |           16.8 ms |
| Scroll 300 cards on desktop |        60 fps |         60 fps |          23.1 ms |           16.8 ms |
| Scroll 60 cards on mobile   |        60 fps |         60 fps |          17.4 ms |           17.4 ms |
| Scroll standings on mobile  |        60 fps |         60 fps |          17.8 ms |           17.5 ms |
| Replay 10 lines on mobile   |        60 fps |         60 fps |          17.8 ms |           17.5 ms |

With normal motion, idle script work on the 60-card desktop page was 21 ms per second, compared with 1 ms under reduced motion. Mobile scoreboard replay used 467 ms of main-thread task time per second, compared with 117 ms scrolling. In a separate desktop stress test with 50 lines, hiding the legend during replay brought task time from 224 to 153 ms per second. If replay struggles on slower devices, profile [per-frame legend updates](../../src/lib/components/scoreboard/ScoreHistory.svelte) first.

### Measurement setup

- Headless Chromium 143.0.7499.4. Desktop used 1440 × 900 on loopback. Mobile emulation used 390 × 844, 2× pixel density, 4× CPU slowdown, 60 ms latency and 10 Mbit/s down.
- The gzip preview served a completed event, six challenge categories, 20 standings rows, 60 scores per graph line and 1,000 solves with 20 displayed. Scheduled polling was inactive.
- Each timing is a local sample. The search test measures a scripted update. It excludes physical keystrokes and network requests. Heap measurements use Chromium after forced garbage collection and exclude native graphics memory.
- Tests run serially. The bundle check reports compressed JS and CSS using per-file gzip. The profile measures actual navigation requests and records JSON Lines. All timing samples use real browser clocks.

## Repeat the profile

From `frontend/`, use an existing production build or run `npm run build` first. Use the installed Playwright Chromium or set `CHROMIUM_PATH` to an existing Chromium executable.

```sh
TRXD_BUNDLE_REPORT=1 npm run test:browser -- --workers=1 tests/browser/bundle.e2e.ts
PROFILE_GROUPS=load,interact RUNS=5 node tests/performance/profile.mjs > /tmp/trxd-load.jsonl
PROFILE_GROUPS=frames RUNS=3 node tests/performance/profile.mjs > /tmp/trxd-frames.jsonl
PROFILE_GROUPS=memory,diagnose,coverage node tests/performance/profile.mjs > /tmp/trxd-memory.jsonl
```

The preview uses a temporary loopback port and serves only local files and sample data. Assertions check route content, card and graph counts, account request counts, navigation without reloads, visible canvases, and browser errors. Timings are observations so a busy machine does not turn a performance comparison into a flaky pass or fail.
