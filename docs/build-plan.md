Sanitised public copy of ~/code/plans/northwoods-first-light-2026-12-24/build-plan.md, 2026-12-24; names, addresses and pointers to the old private content replaced by roles per D-34 and D-56.

# Build plan — Up North

Drafted 2026-12-24 from the read-only review of the existing game (`~/code/plans/northwoods-review-2026-12-24/review.md`) and a reuse audit of its code and assets (§1.3 and §1.4). Revised the same day after a two-critic review (completeness and feasibility); their verified corrections are folded in and the list of what changed is in §10. The new repository is `up-north` at `~/code/repos/up-north`: on 2026-12-24 it is an empty `git init` on `master` with no commits, no remote and no GitHub repository yet. The existing repository (`~/code/repos/new-northwoods/northwoods`, called OLD below, public at the old public repository) is a source to lift from and is not changed by this plan.

**OLD is read-only.** Files are copied out of it by path; nothing is written, installed, run in place or committed inside it (read-only git queries are the one allowed command); scripts that need its modules import them by absolute path or from a scratch copy. Every session snapshots `git -C OLD status --porcelain` and `find OLD -newer <marker>` at start and end and records "OLD unchanged" in §8 (D-55). The recommended privacy pass on OLD (O-4, O-12) is the owner's separate work and is never done under this plan.

The plan follows the owner's working style from the earlier spec-first showcases: one milestone per session, tests before domain code, a decisions log for every open point, gates that name the commands that prove them, approval before every push, and a milestone record kept in this file.

**What is being built.** One game with one door and one verb. A quiet Wisconsin-winter game about Timber, a brass-jointed wolf who reads the land, with a finished ten-minute first act in Wausau built from the old relay arc, a 90-second Conover coda with a real place to visit, the engineering visible from inside the game, and a Chapter 2 that grows one northern town per release. No weapons, clocks or gambling on the default path. No real people. The repository is `up-north`, the Wisconsin phrase for the Northwoods, and "Up North" is the default title (O-1). The first act is called "First Light": first light is when the ice is thickest and the valley is readable, and it is the time the old game already starts at.

## 1. Preflight: what was verified before planning

### 1.1 The source repository, as measured

- 32,215 lines in 168 ES modules under `OLD/site/lib`, no bundler, Three.js r0.180.0 vendored (720 KB), a Canvas fallback renderer (960 lines), 41 `node:test` files (330 cases, 2,585 asserts, 7,110 lines) that drive the simulation with no DOM, a 2,615-line Playwright runner in three CI shards, a Pages publish gated by `workflow_dispatch`. 69 commits, 2026-12-18 to 2026-12-24, all by the owner. `.git` is 213 MB and `art/` 109 MB of tracked PNG, JPG and MP4.
- The static import graph has zero cycles. Two edges cause almost all of the tangling: `winter-light.js` imports `winter.js` (28 modules follow), and `winter.js` imports `outings.js`, `town-sites.js`, `snow-jobs.js` and `reputation.js` (about 1,500 lines of dialogue and economy follow). Both cuts are small. `conditions(minutes)` has five call sites in the whole tree, four inside `winter.js` and one in `winter-light.js` (`shadowRay`), and `shadowRay` has two callers (`moonlight.js:91`, `optics.js:130`). `moonlight`, `shade` and `winterLight` are GLSL string constants, so the wolf rig modules that interpolate them need only their import paths changed.
- `region.js` (258 lines, 16 import lines) is imported by 63 modules but its own closure is 15 small data leaves (1,156 lines, no Three.js, no DOM). Seven of its area imports are northern-town or sandbox data (`outing-sites`, `weston`, `junction`, `ramps`, `frontier`, `town-sites`, `lakeland`, 394 lines) referenced about 70 times in its body (`apron` 6, `musky` 6, `dockDistance` 5, `clinic` 4, `additions` 4 and so on), so the prune is a body rewrite with a golden test behind it, not an import edit. `travel.js` imports `outing-sites`, `frontier`, `town-sites` and `lakeland` too, and its `thinZones` is `[...weakIce, ...cracks]` with `cracks` from `lakeland`. `waystations.js` imports `frontier` and `lakeland`. `gps.js` has 11 imports.
- `mechanics.js` (199 lines, 30 importers) is three things in one file: `clamp`, the howl-call codec (`validCall`, `howlFragment`, `readHowl`, `addNote`, `timeline`, `payloadInfo`) and the arcade run plus weapon table. Most importers only want `clamp`, but `motion.js` imports `duration` and `obstaclePose`, and `wilderness.js` imports `duration`, `gateAt` and `lanes` plus `obstacles` from `trail.js`.
- `roam.js` (871 lines, 49 imports, closure 74 modules) is the DOM-free simulation facade every test drives: `startExplore`, `advanceExplore`, `action`, `progress`, `resumeExplore`, `objective`, `prompt`, `destination`. Its separable escort logic (`accompany` about l.596-657 with the 54 m snap at 605, `follow` 658-704, `followTimber` 705 on, and the stage transitions at 325-329, 362-368 and 562) is about 200 lines. `destination()` is a 10-branch chain into 8 modules. `relay.js` (77 lines) keys on `s.stage===3`, broken targets, weapon locks and `s.relay.{lake,city,lit}`, so it is reference, not a lift. `explorer.js` (912 lines, 41 imports) is the DOM shell and has no test.
- OLD's tests do not port as-is. Ten of the test files the plan names import `roam.js`; others import cut modules (`sled-trails.test.js` imports `ufo`, `woodland`, `journal`, `valley`; `timber.test.js` imports `chatter`, `overheard`; `outings.test.js` imports `weston` and `the household art module`; `realism.test.js` imports `ice`, `trail`, `banks`). The portable things are the assertions and the driving pattern. Appendix D maps each file.
- The wolf model pipeline: `scripts/sculpt.py` (Blender 4.3, headless) writes `art/sculpt.json.gz` (655 KB); `scripts/export-wolf.js` (plain Node, imports `site/lib/wolf.js` and `motion.js`) writes `site/assets/timber.glb.gz` and `timber-lite.glb.gz`; `site/lib/model.js` inflates them with `DecompressionStream` and maps mesh names onto the joints `wolf.js` drives, with a procedural fallback if the file is missing. The exporter runs in under a second and is deterministic across Node 20 and 24, but its output does not match the carried GLBs (1,485,407 versus 1,485,392 bytes for lite; decompressed hashes differ too): the carried files date from 2026-12-21 and the rig was edited on 2026-12-22. The carried GLBs are stale; the rig is the truth.
- Textures: 12 WebP maps, 3.9 MB, loaded by name concatenation in `wilderness.js`, each with a 12 s timeout and a flat-colour fallback. Five AI-generated with prompts recorded, two procedural from `scripts/surfaces.js` (needs ffmpeg with libwebp), five Poly Haven CC0 with authors credited.
- Save keys in OLD: `northwoods.valley.v1`, `northwoods.winter-lights.v1`, `northwoods.journey.v1` plus settings. The new game uses new keys, so nothing collides if both are open in one browser.
- The white wolf has no name in OLD ("the white wolf" throughout). The station is `tower={x:38,z:-12,name:'Signal station'}` in `region.js:25`.

### 1.2 Toolchain on the build machine

- `node` on PATH is v20.20.2 from `~/.local/bin/node`, which sits before nvm on PATH and shadows `nvm use` (nvm reports 24, `node -v` says 20). Under nvm: 24.24.0 (the `default` alias) and 26.15.0. Every command in this plan assumes Node 24 is first on PATH (`export PATH="$HOME/.nvm/versions/node/v24.24.0/bin:$PATH"`, or remove the shadowing binary); with Node 20 on PATH, `engine-strict` refuses `npm ci`. On Node 24, `node --test tests/` with a bare directory fails ("Cannot find module"), so the test script uses a quoted glob.
- Playwright 1.66.0 is installed in OLD's `node_modules` with Chromium 1259, the headless shell and Firefox 1555 under `~/.cache/ms-playwright`. `/usr/bin/google-chrome` and `/usr/bin/firefox` exist. OLD's browser runner needs `--enable-unsafe-swiftshader` and waits of up to 240 s; software-rendered frame rate was not measured.
- `gh` is logged in as NorthwoodsCode and `git config user.name` is NorthwoodsCode. gitleaks 8.30.1 is at `~/.local/bin`.
- ffmpeg 6.1.1 is installed with the libwebp and libx264 encoders, so the two procedural textures and a trailer can be regenerated. Blender is not installed, so the wolf is exported from `sculpt.json.gz` and never re-sculpted here.
- No Python package manager; `python3 -I` for scripts is fine. No docker.
- Reference stills for the render gate are copied to `~/code/plans/northwoods-first-light-2026-12-24/reference-stills/` (`dawn.jpg`, `explore.jpg` from OLD's `art/stills`), outside any repository.

### 1.3 Reuse audit: what lifts cleanly

Closure = transitive static imports inside `site/`, Three.js excluded. "Leaf" is 5 modules or fewer, "cluster" 20 or fewer on the region base, "tangled" more than 20. Target layers are those of D-03.

| Cluster | Members (lines) → layer | Verdict |
|---|---|---|
| Shared leaves | seed (3), quality (45) → sim; geography (35), sled-trails (119), conover-layout (91), timber-lines (183) → content; winter-rescue (218, a Three.js builder) → render; almanac (85, paints a canvas) → shell; scene-frame (8), controller (36) → shell | Copy with their assertions on day one; feedback-data is not carried (D-32) |
| Region base | region (258) plus habitats, downtown, roads, waystations slice, sled-trails, seed, geography → sim | Body rewrite behind a 20-point golden test of `ground()` and `terrainHeight()`: about 8 modules, 600 lines |
| Navigation | navigation (174), travel (85, cut four imports, own the Wausau cracks), gps (70, 11 imports trimmed to 4), minimap pure exports (61) → sim | Cluster on the region base |
| Sled physics | snowmobile (213), drift (66), suspension (67), sled-trails, fleet reduced to one row, free-ride: `surface()` (389-398), thin-ice branch (457-470), mount/dismount/recover (238-316), save/load (575-605) lifted as blocks and `rideStep` (437-570) rewritten without flight, plow, ram, incidents, ignite, bump and quips → sim | About 250 logic lines before reformatting; the highest value per line |
| Weather and light | winter (105, cut four imports) → sim; winter-light (89, `shadowRay` takes a sky argument), moonlight (188), optics (162), environment (leaf), ice (303) → render | After the two cuts the chain is six modules |
| Wolf rig | wolf (445), forge (316), motion (218), head (177), anatomy (257), coat (120), pelt (484), model (59), cinema (233) → render/wolf | Import paths only; mesh names unchanged; `motion` needs three pose helpers from `mechanics` moved into `render/wolf/pose.js` |
| Campaign beats | the `roam.js` escort slice (about 200 lines), relay (reference), deer (95), sightings (89), combat (139, S1 only), outings Missing Angler slice (about 40 of 210), district Last Call (128, inject `say()`), expeditions Conover levers (about 20 of 146) | Clusters on the region base; the objective chain is replaced by the step table |
| Tourism walk | winter-lights (123), winter-prints (284), journey (144), journey-land (352, imports snowmobile, so after M2a) are leaves; winter-tour (409) and journey-tour (382) are DOM shells to rewrite; winter-landscape (257) and conover (375) lift with the light chain | Logic and saves lift; the DOM layer is new |
| Terrain render | wilderness (342, cut the course imports and `trail.obstacles`), forest (210, `settlement.batch` extracted), conifers (201), banks (298), wausau (316, cut lakeland, waystations-north, `weapons.glow`), powder (151), snowfall (48), winter-ice (66), wildlife (163), forest-fauna (118), trail slice (`companions` only) → render | About 2,400 lines after cuts |
| Rewrite, do not lift | valley (827, 37 art imports), world (517), software (960, 130-module closure), explorer (912), atlas (357), roam (871 minus the escort slice) | New world builder, new shell, new map, new step-table facade |
| Not carried | casino (1,368 with overheard), pedestrian-impacts, incidents, traffic, roadside, stunts, ramps, garage, reputation, snow-jobs, junction, service-desk, darts, fishing, deer-camp, rumors, local-stories, chatter, local-lines, overheard, detours, events, steam, works, outfit economy, weapons wheel, 18 vehicle types, airfield, ufo, the household art module, weston, town-sites, town-menu, field-guide, systems pins, field-log, settlement (except `batch`), mechanics arcade run, feedback worker, `tests/browser.js`, `tests/ci.test.js` | Stays in OLD; some return later behind a door (§3 stretch) |

### 1.4 Assets: carry, rework, blocked

Carry, about 11.7 MB: `art/sculpt.json.gz` and the GLBs re-exported from it at M2b (D-50), the 12 textures, `timber-winter.webp`, `timber-portrait.webp`, `02-machinery.webp`, `03-pack.webp`, `mark.svg` (a neutral geometric wolf mark), three WOFF2 fonts with their OFL notices, Three.js with its MIT notice, `scripts/export-wolf.js`, `scripts/sculpt.py`, `scripts/surfaces.js`, `server.js`, `.github/workflows/check.yml` and `.github/scripts/push-checks.mjs` with names and URLs parametrised. Every carried image and GLB passes `tools/scan-assets.mjs` (D-43) before it is committed.

Rework: `awakening-clean.png` only if a title plate is wanted, with the recorded prompt scrubbed of the owner's name; `render-opening.js` if a trailer is wanted; the feedback worker only with an account and a retention note (stretch S4).

Blocked, never copied: the greeter portrait SVG; `art/originals/01-awakening.png` (baked lettering with the owner's name and title); the art README lines quoting that prompt; the household art module, `weston*.js`, `town-sites.js`, `town-menu.js` and every file naming the household, the clinic or the casino host; two README lines; `feedback/wrangler.jsonc` (live database and rate-limit IDs); `.feedback-data/`; `art/awakening.mp4`; the 73 stills and 16 journey screenshots (real towns, a real fire truck, a real casino; regenerate what the new README needs); git history.

Rights gaps to close in the new repo (D-28, D-29): OLD has no LICENSE; AI generation is disclosed only as "the built-in ImageGen tool" with no vendor, model, date or terms; prompts for two plates are missing; there is no consent record for anyone; the Poly Haven table lacks download dates.

### 1.5 Owner decisions

| # | Question | Blocks | Default if the owner says nothing |
|---|---|---|---|
| O-1 | Game title (the repository name is decided: `up-north`, 2026-12-24) | M0 | Title "Up North", first act "First Light"; `github.com/NorthwoodsCode/up-north`, public, created at M0 with approval; Pages base `/up-north/`; the local checkout at `~/code/repos/up-north` is renamed from `master` to `main` before the first commit, as the sibling repos |
| O-2 | License for code and for assets | decided 2026-12-24 | MIT, copyright holder the GitHub handle (no personal name in the repo, O-10); third-party items keep their own licences in `THIRD_PARTY.md` |
| O-3 | Keep Conover as a real place in the coda, with the fiction label and official park link as today | M5 | Keep it real and labelled, regenerate the stills without the fire department's name on the truck, and do not contact any Chamber until the M5 pilot has run |
| O-4 | Does the old repository get a privacy fix pass and an archive note | M4b publish (see O-12) | Out of this plan as work; recommended as a separate two-day pass |
| O-5 | Audio on by default, or opt-in as today | M6 | Opt-in, remembered per browser; every sound cue has a caption and a visual twin |
| O-6 | The Chapter 2 town order | M7 | The old south-to-north order: Merrill, Tomahawk, Minocqua, Rhinelander, Eagle River, Boulder Junction, Conover, Land O' Lakes; Rhinelander's Hodag stays the finale |
| O-7 | Node 24 or 26 | settled | 24, as the sibling repos; `.nvmrc` is `24` |
| O-8 | Who plays the M4b and M5 gates | M4b, M5 | Three strangers for the first act, the roadmap's five residents and five newcomers for the coda; the owner recruits and records per D-41 |
| O-9 | Reuse the owner's quadflow four-role workflow for milestones | nothing | Not assumed; this plan is written for single-session work by one builder |
| O-10 | Does the game link to the résumé site, and does the owner's name appear anywhere | M4b | A "Made by" line in Behind the game with the résumé site URL and the GitHub handle; no email address, no full name in content or code (D-19 forbids the email) |
| O-11 | Any traffic counting on Pages (the sibling sites use Umami) | M6 | None in v0.2; revisit after the stranger test |
| O-12 | Is the old repository's privacy pass done before the new one is public | M4b publish | Yes: the new README links the design review, and both sit under one account, so the old content should be gone from the live build before `v0.1` is published |
| O-13 | The white wolf's name | M4a | "Birch" (white bark, a Northwoods tree); fictional, like every character |

### 1.6 To verify at M0 against the npm registry

`@playwright/test` (the one dev dependency, D-47; pin the version that matches an installed Chromium, or let `npx playwright install chromium` fetch one), and nothing else. There are no runtime dependencies. Three.js stays vendored at r0.180.0; an upgrade is a decision, not a drift. Record the registry date in §8.

## 2. Decisions that resolve open points

| # | Decision | Reason |
|---|---|---|
| D-01 | Node 24 pinned in `.nvmrc`, `engines.node ^24`, `engine-strict=true`. CI runs on 24 via `actions/setup-node@v4` reading `.nvmrc`. `CLAUDE.md` and the README say `nvm use` first. | Matches the sibling repos; `DecompressionStream` is needed by the model loader in tests; the machine's PATH node is 20 |
| D-02 | No bundler. Native ES modules served from `site/`, playable from a checkout with `npm start` as today. `tools/manifest.mjs` generates the `<link rel="modulepreload">` list for the title closure and an import map for `three`, checked in. After first paint the title injects modulepreload links for the explore entry's closure while the player reads the title (the review's "prewarm on title idle"). | Keeps the old game's best operational property; fixes its serial import waterfall |
| D-03 | Layout: `site/index.html`, `site/main.js`, `site/shell/` (DOM, input, HUD, dialogs, audio), `site/sim/` (DOM-free simulation), `site/render/` (Three.js builders, `render/wolf/` for the rig), `site/content/` (data: steps, sites, notes, lines, bindings, characters, tuning), `site/assets/`, `site/vendor/`; `tests/`, `tests/e2e/`, `tests/golden/`, `tools/`, `docs/`. | The old repo's one flat `lib/` hid which modules were safe to import where |
| D-04 | Layer rule, enforced by `tests/graph.test.js`: `content` imports nothing but `sim/util.js` and other `content` (amended at M0: content packs reference each other); `sim` imports `content` and `sim`; `render` imports `sim`, `content` and `three`; `shell` may import anything; nothing imports `shell` or `main.js`. No cycles. Static and dynamic imports both count for the layer and cycle checks; only static imports count for closures and budgets (amended at M0). Path check: no module under `site/` imports a path containing `casino`, `pedestrian`, `weapon` or a household-art path token. | The two high-leverage cuts from §1.1 become a rule, not a memory |
| D-05 | One state object `s`, created by `sim/state.js createState(seed)`, advanced by `step(s, input, dt)` at 90 Hz substeps as today, saved by `save(s)` and restored by `load(blob)`. Subsystems register `{id, init, save, load, step}` in `sim/registry.js` from the explore entry, not statically from `registry.js` itself; nothing hand-lists thirty savers in three places. | The old `startExplore`, `progress` and `resumeExplore` repeat the same list and drift |
| D-06 | Goals are data. `content/steps.js` holds the first act as steps `{id, enter(s), objective(s), destination(s), prompt(s), arrived(s), fail(s), teach, caption, next}`. `sim/goals.js` resolves the active step and derives destination from it; objective text, compass target, interact prompt and arrival are read from that one place. `tests/content.test.js` validates every step, site, note, line and binding against a schema. `tools/steps-diagram.mjs` emits a Mermaid state diagram of the table into `docs/steps.md`. | Replaces the 32-branch `objective()`, the 10-branch `destination()` and the prompt chain |
| D-07 | Saves carry `{v:1}`. `sim/save.js` validates, runs a `migrate()` ladder, and on rejection copies the old blob to `<key>.previous` before writing anything. Keys: `up-north.valley.v1`, `up-north.settings`, `up-north.lock`. Behaviour per D-40. Tests cover a v1 round-trip, a corrupt blob, a future version, storage that throws, quota exceeded and a second tab. | The old game silently started over and overwrote the save within 3 s |
| D-08 | The light chain is cut at one import. `sim/winter.js` keeps `conditions(minutes)` and loses its four economy and town imports. `render/light.js` computes one `sky` object per frame from `conditions(minutes)` and the clock. `winter-light.js` drops its `winter.js` import and `shadowRay(sky)` takes that object; its two callers in `moonlight.js` and `optics.js` pass it. No other render module changes its API. The wolf rig modules change import paths only. | `conditions(` has five call sites and `shadowRay` two; "inject light into ten modules" was wrong |
| D-09 | The wolf rig is lifted whole and unchanged in mesh names: `wolf`, `forge`, `motion`, `head`, `anatomy`, `coat`, `pelt`, `model`, `cinema`, into `render/wolf/`, with `tools/export-wolf.mjs` and `art/sculpt.json.gz`. The pose helpers `motion.js` imports from `mechanics.js` (`duration`, `obstaclePose` and what they need) move to `render/wolf/pose.js`. | The GLB loader depends on the names; the exporter imports the rig |
| D-10 | The world is Wausau only in v0.1 and v0.2, with the old coordinate frame unchanged (den (0,30), spawn (0,22), frozen wolf (0,−26), Signal station (38,−12), lake core (9,−158), downtown (176,−336), Rib Mountain (−204,−308)). Northern towns arrive in Chapter 2 as separate areas loaded by name. | Everything tested in OLD at those coordinates keeps meaning; the north is earned, not listed |
| D-11 | Vehicles: the snowmobile only, as one spec object. No damage model in v0.2: the sled can bog in powder, lose grip on glide ice and break through thin ice (respawn at the last anchor, wet coat, warmth dip). "Recover" repositions only. Plow and tow return with Chapter 2 only if a step needs them. | The old damage ladder had no stakes because Recover was free; stakes come from ice and cold instead |
| D-12 | The senses are the verb. Vision shows scent age (fresh warm and solid, old grey and dashed), thin ice (dark tint and hatching), and a wind streamer. Scent points carry an age; wind is a direction and strength derived from `conditions` (the old `s.sky.wind` scalar gains a direction). Animals and the companion test the wind against position. Every Vision cue has a colour and a non-colour channel. | The old Vision was a GPS toggle |
| D-13 | Ice thickness is a pure function `sim/ice-thickness.js thickness(x, z, minutes, sky)` over the lifted `thinZones` (the Wausau `weakIce` plus the Wausau `cracks` moved out of `lakeland` into `travel`'s own data), thicker after a clear night and at low sun, thinner at midday and under a squall. The walker and the sled both read it; the sled's load against thickness decides fracture. One table test over the 3-day cycle pins it. Thresholds per D-38. | Makes dawn the safe crossing and gives the first act its route-and-timing decision |
| D-14 | The companion (the white wolf, O-13) has a cue state: `notice` (stops, lifts her head toward the thing), `refuse` (will not step on ice below the D-38 threshold; waits), `follow`, `scout`. The old breadcrumb follow and the 54 m snap are kept. She is present for the whole first act after the den beat; before it the ice clue is Vision itself. There is no solo mode in v0.2. | "The companion notices first" is the emotional centre; the docs asked for it |
| D-15 | No weapons on the default path. The three weapons, heat and the wheel are not lifted in v0.2. The two bosses return as opt-in Challenges in stretch S1 with a no-combat resolution each. The frozen-wolf beat uses Vision, howl and the Signal station's plate instead of a fireball (§3.1). | The repo's own rule for learning routes, and the first minute no longer needs an untaught verb |
| D-16 | One meter, warmth: wet coat, wind, cold and the clock drain it; lee, a lit shelter and daylight restore it; low warmth caps stamina and slows sprint. No death. "Gentle winter" in settings halves the drain. On by default. Rates per D-38. The den beat's break-through is the first warmth lesson, and `tests/act1.test.js` asserts the warmth dip and recovery. | Survival in OLD was off and touched only sprint; cold is the antagonist that needs no enemies |
| D-17 | One journal, Field Notes, in `content/notes.js` and `sim/journal.js`: entries `{id, place, kind (Nature, History, Folklore or Timber), text, source?, reviewed?, teller?, fiction?}`. `tests/notes.test.js` fails if a History or Nature note lacks `source` and `reviewed`, or a Folklore note lacks `teller`. `reviewed` per D-39. The first six notes are listed in §3.2. | The docs asked for it; the test makes the sourcing rule enforceable |
| D-18 | Content packs: `content/wausau.js` (sites, steps, lines, notes), `content/conover.js`, `content/bindings.js`, `content/characters.js` (every character, each `fictional: true`), `content/tuning.js` (D-38). Timber's captions: 60 lines curated from `timber-lines.js` into 12 situations (wake, Vision on, thin ice, break-through, howl, companion refuses, three relay-lit lines, cold, sled mount, end), 5 per situation, none naming a real person or business. The roast decks, casino gags and the running gags are not carried. | Keeps the voice that is the differentiator; drops the filler |
| D-19 | Forbidden content is tested without naming it. `tools/forbid.mjs` reads a private list outside the repo and writes `tests/forbidden.sha256`. `tests/forbidden.test.js` lowercases every file under `site/content`, `site/shell`, `README.md` and `docs/`, splits on non-letters, and hashes every unigram and every adjacent bigram with SHA-256, failing on any match. The list is a private list of sensitive words and word pairs; common single words are not on it. A SHA-256 of a short token can be confirmed by someone who already guesses it, so the list protects against republishing names, not against confirming a guess; the real control is D-29. The public copy of this plan describes the list only as "a private list of sensitive words and word pairs" (amended at M0). | Removal without a test is a hope; a plain-text list would republish the names |
| D-20 | The shell is new and small: `shell/explore.js` (about 300 lines) binds input, HUD and the render loop around `sim`. The HUD has a calm layer only in v0.2: objective, bearing with metres, Map, Pause, Interact; on touch the four verb buttons Howl, Vision, Sprint, Jump plus Interact, Map and Pause as chrome. Every dialog has a focus trap and labels; every HUD control is reachable by keyboard; every effect has a reduced-motion variant from the day it is built (the OS flag and the setting both select it). Input type is detected in JS at the first keydown or touch, never by window width. The 9-pane map becomes Map, Journal, Settings. | The old shell was 912 lines, 11 touch buttons and 32 keys; reduced motion audited at the end was too late |
| D-21 | `content/bindings.js` is the one table `{action, keys, pad, touch, context}`; it generates the Controls dialog, the one-shot coach cards, the `<kbd>` badges and a README fragment through `tools/readme-controls.mjs`. A test fails if the README fragment is stale. | Help text drifted across four places in OLD |
| D-22 | Title: three actions, Play (or Resume when a save exists), Behind the game, Settings; a one-line proof under the title generated from `tools/stats.mjs` (modules, tests, cycles, first-act bot steps) and checked in as `site/content/stats.json`. The awakening film and the arcade run are not in v0.2 (stretch S3). | Thirteen controls and a primary button to another product was the first thing a reviewer met |
| D-23 | Behind the game is a panel in the pause menu and the end card with four live demos that call real modules: the active step and its guards from `sim/goals.js` against the player's save; `sim/navigation.js` A* drawn over the real map; the `thickness()` curve over the clock; the save migration ladder. Plus `stats.json`, the steps diagram, and links to the repo, the design record and, per O-10, the résumé site. | A demo that computes something is evidence; the old seven pins printed canned text |
| D-24 | WebGL only in v0.2. On WebGL failure the shell shows the hero still, the reason, a reload button and a link to the Field Notes as a text page, so the sourced content is still readable. `tests/e2e/webgl-off.spec.js` stubs `getContext` to null and asserts that page. A Canvas renderer is stretch S2. The audience lost is recorded in §5. | The old fallback was 960 lines and a 130-module closure |
| D-25 | Audio from the old synthesized `sound.js` in `shell/audio.js` (wind bed, howl, notes), opt-in per O-5, with one new cue for "listen": a low hum under the ice that rises with Vision held. Every cue has a caption line and a visual twin (the hum has ripple rings), so the first act is finishable with sound off, and `tests/e2e/a11y.spec.js` proves it with audio never enabled. | "Listen" wants audio; accessibility and reduced motion want a twin |
| D-26 | Tests: `npm test` is `node --test "tests/**/*.test.js"` on Node 24 for sim, content and tools; `tests/e2e/*.spec.js` under `@playwright/test` with three projects (desktop 1280×720, phone portrait 390×844 touch, phone landscape 844×390 touch), each spec failing on any console error matching `THREE.` or `WebGL`, per-spec timeout 4 minutes; `tests/graph.test.js` (D-04), `tests/forbidden.test.js` (D-19), `tests/notes.test.js` (D-17), `tests/content.test.js` (D-06), `tests/budget.test.js` (D-31), `tests/style.test.js` (D-30), `tests/provenance.test.js` (D-28). The sim is driven headlessly through `tests/fixture.js` (D-52); a bot plays the whole first act in `tests/act1.test.js` in all six relay orders. The e2e act test plays the den beat in real time and then uses the D-48 hook. | OLD's DOM-free discipline is its best engineering trait; keep it and add the invariants; a real-time browser drive of a ten-minute act is not a reliable gate |
| D-27 | CI: `check.yml` lifted and re-parametrised, Node 24 from `.nvmrc`, `npm ci --ignore-scripts`, then `npx playwright install --with-deps chromium` in the e2e jobs; matrix `unit`, `e2e-desktop`, `e2e-phone` (three jobs, the phone job runs both phone projects); publish on `workflow_dispatch` with the branch-moved guard and `push-checks.mjs` pointed at the new workflow name; the build stamps the short SHA into `index.html`; no feedback URL. The unit job checks out full history and runs `gitleaks git` over it after `npm run check` runs `gitleaks dir` over the tree (amended at M0). Dependabot for Actions only. | The old pipeline was good; only its hard-coded names change and the browser install was implicit |
| D-28 | `LICENSE` is MIT (O-2, 2026-12-24). `THIRD_PARTY.md` lists Three.js (MIT), Barlow Condensed and Manrope (OFL 1.1), Poly Haven maps (CC0, authors, download date). `docs/provenance.md` is a table per generated asset: file, tool, model and date if known, prompt, human edits. The README carries one AI-disclosure paragraph. `tests/provenance.test.js` fails if a file under `site/assets` has no row. | The gaps found in OLD's RIGHTS.md, now with a check |
| D-29 | No real person, business, or residence appears in content. Real places appear only as public landmarks with a source and, for Conover, the fiction label and official link that OLD already uses. The consent log at `~/code/private/up-north-consent.md` is the owner's; in v0.2 it records that no real person appears, and any future entry is an owner decision. | The review's one finding that can hurt the owner |
| D-30 | Style: readable JavaScript. Spaces after commas, descriptive names for anything exported, one statement per line, lines at most 140 characters, a comment on every module header saying what it owns. Lifted modules are reformatted as they are ported, not before, so line counts in this plan are pre-format counts. `tests/style.test.js` enforces the line limit and the header comment. No linter dependency. | The old files a maintainer must edit had 400 to 650 character lines |
| D-31 | Budgets, asserted by `tests/budget.test.js` against the generated manifest: first paint is the static closure of `main.js`, which may import only `sim/save.js`, `content/stats.json` and the title's own shell module, at most 12 modules and 60 KB raw before Three.js; the explore entry's closure at most 100 modules, measured at the end of M3a and pinned as D-54 then; `site/assets` at most 12 MB; the lite GLB is chosen on phones and on `quality.light`. | Keeps the no-bundler choice honest; the earlier 30/90 figures were guesses |
| D-32 | Settings: reduced motion (also honours the OS flag), Gentle winter, audio, follow camera, graphics preset from the lifted `quality.js`. No telemetry and no feedback worker in v0.2 (O-11, S4). "Rate this" links to a GitHub issue template. | OLD's feedback worker needs an account and a retention policy |
| D-33 | Tags: `v0.1` after M4b's gate (first act playable), `v0.2` after M6's gate (release). Every push and tag needs the owner's approval in the session. | The owner controls what is public |
| D-34 | The design record in the public repo is a sanitised copy. At M0, `docs/build-plan.md` and `docs/design-review.md` are written from this file and the review with every name, address, business, email and name-bearing module path replaced by a role ("the household greeters", "the clinic site", "the household art module"), and they must pass `tests/forbidden.test.js`. The originals stay in `~/code/plans`. `CLAUDE.md` from Appendix A. The README stays under 60 lines. | The originals carry the exact strings D-19 forbids |
| D-35 | Chapter 2 is built one town per session after v0.2, each as a content pack plus at most one new sim rule, re-cut from OLD's North Line steps as lead chains (notice, read, choose, found thing). The Missing Angler and Last Call are lifted as the Wausau outings in M7a. The M5 pilot informs Chapter 2 but is not on the v0.2 critical path. | "Journey north feels remote" is earned by distance, cold and light, not by a list |
| D-36 | Story premise. Timber wakes at the den at first light; Birch (O-13), the pack's white wolf, is gone. Her scent runs north across the pond to the old prison yard below the Signal station, where she stands iced to the brass, her cells dark, a dead cable running east to the station. Timber reads her with Vision, calls with a howl (she answers one note: alive), follows the cable, steps the station's plate, and the cable lights and thaws her. She follows him home and will not step where the ice is thin: she knows ice better than he does. From then on she notices first. Timber never speaks aloud; his lines are captions. The valley's three relays went dark the same night; lighting them is the first act. The voice at the end is the Conover relay keeper, fictional, who says the lights are going out up north. | The plan had "the companion notices" before the companion existed |
| D-37 | The den beat (rescue and escort home) must finish before any relay step can enter, as OLD gated relays on stage 3. The sled is parked at the den and unlocks with the relays. | The verbs are taught in order: move, Vision, ice, howl, interact, follow |
| D-38 | Initial tuning in `content/tuning.js`, re-validated at the M2a and M4b gates and recorded in §8: thickness is in centimetres; the walker breaks through below 5, the sled fractures below 12 at speed or below 8 at a crawl, Birch refuses below 8; first light after a clear night adds 6 over the midday value, a squall subtracts 4; scent half-life 6 minutes of game time, Vision shows "fresh" under 4 minutes; wind drift ±30° around the forecast direction; warmth 0 to 100, drains in 6 minutes standing in open wind at midday, 15 in lee, a break-through costs 25, a lit shelter restores 10 per minute, daylight 2 per minute; pace distance 12 m and snap distance 54 m as OLD. | Numbers a builder can start from; the gate decides whether they stay |
| D-39 | `reviewed` on a Field Note means the owner checked the text against the cited public source on a named date, written as `reviewed: '2027-01-05 by owner'`, until a partner or resident review exists, which then replaces it. | No resident or partner has ever reviewed OLD's content |
| D-40 | Save behaviour: autosave every 10 s, on every step arrival and on `visibilitychange` to hidden; no write while `s.loadState === 'rejected'`. On a rejected load the shell shows "Your saved valley is from a version this build can't read" with three choices: Download backup, Start new, Try later (leaves storage untouched and plays nothing). With storage unavailable or over quota the game plays in memory behind a one-line banner. `up-north.lock` holds a tab id and timestamp; a second tab sees a fresh lock and shows "Open in another tab" with a Take over button. | D-07 had tests but no behaviour |
| D-41 | Stranger playtest protocol (M4b gate). Three people who have not seen the game, unprompted beyond the link, on their own device, with a one-line consent ("may I note what you do and say"). The owner records: device and input, finished yes or no, minutes to the den beat's end and to the first relay, what Vision showed in their words, where they stalled. Pass: two of three finish within 15 minutes and can say what Vision showed. Fail blocks M5 and sends the work back to the senses and the soft failures, not to more content. | A gate needs a pass condition |
| D-42 | Review items deliberately not adopted, with reasons, in §2.1. | The critics found six silent drops |
| D-43 | Asset hygiene: `tools/scan-assets.mjs` runs over every file under `site/assets` and `art/`: strips EXIF and XMP from WebP and PNG (`ffmpeg -map_metadata -1`), fails on any printable string in a GLB, WebP or JSON that hashes to a forbidden token, and lists files without a provenance row. `npm run check` runs it and `gitleaks detect` with the repo's own config. | Baked lettering and metadata were how the owner's name got into OLD's art |
| D-44 | No analytics or telemetry of any kind in v0.2 (O-11). | A game about a place should not watch its players until the owner decides it should |
| D-45 | Browser support: current Chromium and Firefox on desktop, Safari 17 and later on iOS, Chrome on Android. The minimum phone class is a 2021 mid-range Android holding 30 fps at the lite GLB with the default preset; the owner measures it on a real device at M6 and records the result. | D-31 picks the lite GLB on phones; someone has to hold one |
| D-46 | A lit lake-core relay warms its cable: a 6 m wide line from the core to the east shore is always at least 12 cm in `thickness()`. This replaces OLD's `s.relay.lake` stabilising `thinIceAt`, and gives the relay a visible consequence: a safe causeway appears in Vision. | The old flag changed a boolean nobody saw |
| D-47 | Playwright: `@playwright/test` is the single dev dependency; specs are plain `.js`; config enables `--enable-unsafe-swiftshader` and uses the Playwright-installed Chromium, with `CHROME_PATH` as an override for local runs against `/usr/bin/google-chrome`. OLD's custom runner and `--group` scheme are not carried. | Projects and sharding belong to the test package; OLD's 2,615-line runner is what it replaced |
| D-48 | Test hook: when `index.html` is opened with `?test=1`, `shell/explore.js` dynamically imports `shell/testhook.js`, which exposes `window.__un = {state, advance(seconds), teleport(x, z), press(action)}`. It is never imported otherwise, so it is not in any manifest and needs no build flag. The e2e act test plays the den beat for real and then advances through the relays with the hook, asserting end-card numbers against the sim counters. | A real-time browser drive of ten minutes under software rendering is slow and flaky |
| D-49 | The private list at `~/code/private/up-north-forbidden.txt` (mode 0600) is created at M0 with the owner present, from the review's findings, and `tests/forbidden.sha256` is generated from it then. Changing the list is recorded in §8 without quoting tokens. | M0's gate needs the hash file to exist |
| D-50 | GLB golden: at M2b the exporter runs once against the lifted rig and `sculpt.json.gz`; its two outputs become the carried GLBs; the SHA-256 of each decompressed buffer is pinned in `tests/golden/wolf.json`; the gate is "a re-export hashes equal the golden", not "equal to OLD's files". | OLD's carried GLBs are stale against its rig and gzip bytes vary by zlib |
| D-51 | Replacements for imports into not-carried modules: `motion.js` pose helpers → `render/wolf/pose.js` (from `mechanics.js duration`, `obstaclePose`); `wilderness.js` course imports (`duration`, `gateAt`, `lanes`) and `trail.obstacles` → deleted with the arcade course geometry; `trail.companions` → `render/trail.js` slice; `wausau.js weapons.glow` → a local constant; `forest.js settlement.batch` → `render/batch.js`; `winter.js outingSky`, `musky`, `stranded`, `refreshJobs`, `refreshVisits` → deleted with their condition hooks; `travel.js skating`, `cracks` → Wausau data inside `travel.js`; `gps.js` keeps `navigation`, `region`, `travel`, `sled-trails`. The race-pose assertions in `realism.test.js` and `mechanics.test.js` are dropped and said so in Appendix D. | Every carried module with a dangling import, named |
| D-52 | `tests/fixture.js` is the harness for every ported test: `world(seed, at)` builds a state at a place, `hike(s, target, maxSteps)` follows `scentTrail` by setting yaw and calling `step()`, `drive(s, target)` does the same on the sled, `until(s, pred, maxSteps)` steps to a condition, `reload(s)` is `load(JSON.parse(JSON.stringify(save(s))))`. `tests/bot.js` builds `playAct1(s, order)` on top of it. Both are built in M1 before the first ported test that needs them. | OLD's tests drive `roam.js`, which is not carried |
| D-53 | Ported tests keep OLD's assertions and lose OLD's imports; Appendix D says per file what is kept, dropped and rewritten. Ported test files carry a header comment naming the OLD file they came from. | Honest about what "port" means |
| D-57 | Commits in `up-north` use the GitHub noreply address, set in the repository's local git config, so no email address enters the public history; the first commit was amended before the first push. | The owner chose it at M0 |
| D-56 | Content decisions taken at M0 while lifting: a howl caption naming a real police department was removed; a real lakeside bar in three captions and a trail name became the invented "the Lakeside" and "Walleye Run"; the fire-station sign text is the named constant `STATION_SIGN` with its source and fiction label owed at M5; `content/characters.js` exists from M0 and lists Timber, the white wolf, Todd, Cal, Ben and the relay keeper as fictional composites; the ported controller's two weapon actions are named `call` and `sense`; `server.js` carries only the static server (the howl relay is S6); the public design docs carry no commit hashes, repository URLs or file-and-line pointers to the old private content. Tone and dead-system lines in `timber-lines.js` wait for the D-18 curation at M4b. | The privacy critic found them; recorded so the lift stays honest |
| D-55 | OLD (`~/code/repos/new-northwoods/northwoods`) is read-only for every session of this plan: `cp` out of it only; no `npm`, build or render command runs inside it, and the only git commands allowed there are read-only queries (`status`, `log`, `diff`, `ls-files`); golden values are recorded by importing its modules by absolute path or from a scratch copy. Each session records `git --no-optional-locks -C OLD status --porcelain` and `find OLD -type f -newer <session marker>` (`.git` included) at start and end in §8 as "OLD unchanged"; a plain `git status` creates and removes a transient `index.lock`, which moves the `.git` directory's mtime without changing any file (seen at M0). O-4 and O-12 are the owner's separate work. | The owner asked for this guarantee; a rule with a check beats a habit |

### 2.1 Review items not adopted or changed (D-42)

| Review item | Here | Reason |
|---|---|---|
| Days 1–2 baseline fix pass on OLD, ship regardless | O-4, O-12 | This plan is the new repository; the pass is recommended before `v0.1` is public, as separate work |
| Day-3 spike and a pilot on OLD's Mission 1, "if enough, stop here" | Not adopted | The new loop (senses, ice, warmth) is not in OLD, so a pilot there measures the wrong thing; the stranger test at `v0.1` (D-41) is the first external signal, at about day 11; accepted cost |
| Sandbox as one of three title actions | S5 | The sandbox systems are not carried in v0.2; nothing is deleted because OLD stays where it is |
| 20 s skippable awakening film on the title | S3 | Not needed to prove the loop |
| Explore prewarmed on title idle | D-02 | Adopted |
| State diagram generated from the step table | D-06 | Adopted, `docs/steps.md` |
| Schema test for the first-act data pack | D-06 | Adopted, `tests/content.test.js` |
| Canvas parity for new Vision rendering | D-24 | Not adopted; WebGL-off shows the still and the Field Notes text; S2 if the audience exists |
| One word for Town stops | Moot | The old three-pane map is not carried |

## 3. Milestones

One milestone per session. A session may start the next milestone only after recording the gate of the one before in §8. "Lift" names the OLD files to port in that session and what to cut from them. "With approval" marks the owner's steps.

### M0 — Skeleton and pipeline (1 day)

Tasks: in the existing empty checkout at `~/code/repos/up-north`, `git branch -M main` before the first commit (O-1); `.nvmrc`, `.npmrc`, `package.json` (`type: module`; scripts `start`, `test`, `test:e2e`, `check`, `manifest`, `stats`, `forbid`, `scan`, `export:wolf`), lockfile with `@playwright/test` only (D-47); the D-03 layout; README stub with the `nvm use` line; `THIRD_PARTY.md`; sanitised `docs/build-plan.md` and `docs/design-review.md` (D-34); `docs/provenance.md` skeleton; `CLAUDE.md` (Appendix A); `SECURITY.md`; the private forbidden list and `tests/forbidden.sha256` (D-49); `tools/forbid.mjs`, `tools/scan-assets.mjs` (D-43), `tools/manifest.mjs` and `tools/stats.mjs` as working minimal versions over the placeholder (the manifest tool walks imports from `main.js`; stats counts modules and tests); `tests/graph.test.js`, `tests/forbidden.test.js`, `tests/style.test.js`, `tests/budget.test.js`, `tests/provenance.test.js`; `check.yml` and `push-checks.mjs` re-parametrised (D-27) with a `playwright.config.js` of three projects; a placeholder `index.html` that renders the title and the proof line from `stats.json`. `npm run check` at M0 means: `npm test`, `tools/scan-assets.mjs`, `gitleaks detect`, and manifest freshness; README-fragment freshness joins at M3b.

Lift: `seed.js`, `geography.js`, `quality.js`, `scene-frame.js`, `conover-layout.js`, `sled-trails.js`, `timber-lines.js`, `winter-rescue.js`, `almanac.js`, `controller.js` into the layers of §1.3; `mechanics.js` split into `sim/util.js` (`clamp`) and `sim/howl.js` (the call codec); assertions from `geography.test.js` (own data only), `sled-trails.test.js` (the data cases), `timber.test.js` (line checks) and the howl cases of `mechanics.test.js`, rewritten without their OLD imports (Appendix D); fonts, `mark.svg`, Three.js and the three licence files; `server.js`.

Gate: on a clean checkout under `nvm use`, `npm ci && npm run check` passes with the graph, forbidden, style, budget and provenance tests green and the sanitised docs passing the forbidden test; `npm start` serves the placeholder; `npx playwright test` runs one smoke spec on all three projects; CI green on the first push. With approval, in this session: create `NorthwoodsCode/up-north` on GitHub (`gh repo create --public --source . --push`), add it as `origin`, and run one `workflow_dispatch` publish of the placeholder so the Pages base is proven.

### M1 — World base, navigation, state and the fixture, headless (2 days)

Tasks: a golden test of `ground()`, `terrainHeight()` and `regionAt()` at 20 Wausau sample points recorded from OLD before the prune (`tests/golden/region.json`); `sim/region.js` with its body rewritten to Wausau (D-10), `habitats`, `downtown`, `roads`, the `waystations` slice with its `frontier` and `lakeland` imports cut; `sim/travel.js` with its four imports cut and the Wausau `cracks` owned locally (D-51); `sim/navigation.js`; `sim/gps.js` trimmed to four imports; `minimap` pure exports; `sim/winter.js` with the four imports cut and `conditions(minutes)` kept (D-08); `sim/ice-thickness.js` (D-13) with its cycle table in `tests/golden/thickness.json`; `sim/state.js`, `sim/registry.js`, `sim/save.js` with the D-40 behaviour and the first subsystem, position and clock, registered; `tests/fixture.js` and `tests/bot.js` (D-52).

Lift: `region.js`, `habitats.js`, `downtown.js`, `roads.js`, `waystations.js` (slice), `navigation.js`, `travel.js`, `gps.js`, `minimap.js`, `winter.js`; assertions from `gps.test.js`, `habitats.test.js`, `downtown.test.js`, the clock and forecast halves of `winter.test.js` (Appendix D); new tests for `thickness`, `save` (six cases) and `registry`.

Gate: the golden test passes against the pruned region; `hike()` walks spawn to the prison yard and back along `scentTrail` in under 240 steps; `thickness()` over the 3-day cycle is thickest at first light after a clear night and thinnest at midday in a squall, pinned as a table; a v1 save round-trips, a corrupt blob is backed up and refused, a future version is refused, a throwing storage and a full quota play in memory, a second tab is detected; the graph test proves no `sim` module imports anything outside `sim` and `content`.

### M2a — Sled, companion, senses, warmth and deer, headless (2 days)

Tasks: `sim/sled.js` from `free-ride.js`'s four blocks with `rideStep` rewritten for the sled alone (D-11); `snowmobile`, `drift`, `suspension` and a one-row `fleet` spec; `sim/companion.js` with the cue states (D-14) over the old breadcrumb follow; `sim/senses.js` with scent age and wind direction (D-12); `sim/warmth.js` (D-16); `sim/deer.js` and `sim/sightings.js` with the wind-aware spook rule; D-38 numbers in `content/tuning.js`.

Lift: `snowmobile`, `drift`, `suspension`, `fleet` (one row), `free-ride` (the blocks), `deer`, `sightings`; assertions from `drift.test.js`, the sled cases of `free-ride.test.js` and `fleet.test.js`, the deer cases of `backcountry.test.js`, all rewritten on the fixture.

Gate: the same `drive()` across the lake core at the same speed survives at first light and fractures at midday; the companion refuses a line over ice below 8 cm and resumes when the player re-routes; a herd approached downwind bolts and upwind does not; scent age decays and the Vision classification flips at 4 minutes; a break-through costs 25 warmth and lee restores it; the D-38 numbers that survived are recorded in §8.

### M2b — Light chain, wolf rig and the GLB golden (1.5 days)

Tasks: `render/light.js` producing `sky` (D-08); `winter-light.js` with `shadowRay(sky)`; `moonlight`, `optics`, `environment`, `ice`, the `trail` slice; the wolf rig into `render/wolf/` with import paths changed and `pose.js` for the pose helpers (D-09, D-51); `tools/export-wolf.mjs` re-pointed; the first export and the golden hashes (D-50); a `model.js` decode test under Node 24.

Lift: `winter-light`, `moonlight`, `optics`, `environment`, `ice`, `trail` (companions), `wolf`, `forge`, `motion`, `head`, `anatomy`, `coat`, `pelt`, `model`, `cinema`; assertions from `realism.test.js`, `timber.test.js` (wolf parts) and `mechanics.test.js` (wolf parts) minus the race-pose cases (Appendix D).

Gate: every `render` module imports in Node without a DOM; `model.js` decodes `timber-lite.glb.gz` and the joint names match the rig; a re-export hashes equal `tests/golden/wolf.json`; `realism` and `timber` wolf assertions green; the graph test shows `render` imports only `sim`, `content` and `three`.

### M3a — The world renders (1.5 days)

Tasks: `render/world.js` as the lazy explore entry composing `wilderness` (course and `trail.obstacles` cut), `forest` (`batch` extracted), `conifers`, `banks`, `wausau` (lakeland, northern waystations and `weapons.glow` cut), `powder`, `snowfall`, `winter-ice`, `wildlife`, `forest-fauna`, the wolf and companion posed from the rig, lit by `render/light.js`; a minimal `shell/boot.js` that mounts the canvas and steps the sim; the explore closure measured and pinned as D-54; `tests/e2e/smoke.spec.js`: the page loads, one frame renders, no console error.

Lift: `wilderness`, `forest`, `conifers`, `banks`, `wausau`, `powder`, `snowfall`, `winter-ice`, `wildlife`, `forest-fauna`, `settlement` (`batch` only); read `explorer.js` only for how it mounts the frame loop.

Gate: the smoke spec passes on all three projects; stills at the two old camera poses saved under `docs/stills/` and compared side by side with `reference-stills/dawn.jpg` and `explore.jpg` in `docs/stills/compare.md` (a human judgement, recorded); D-54 pinned; `tests/budget.test.js` passes against the real manifest.

### M3b — Shell, input, HUD, Vision overlay and the e2e harness (1.5 days)

Tasks: `shell/explore.js` (D-20), `shell/input.js` from `explore-pointers` and `controller`, `shell/hud.js` with the calm layer and the touch buttons; `render/vision.js` with its visual contracts: scent ribbon coloured and dashed by age, thin-ice tint and hatching, wind streamer, hum ripple rings, howl pulse, each with a reduced-motion variant (D-12, D-20); `content/bindings.js` with `tools/readme-controls.mjs` (D-21); `tools/manifest.mjs` producing the modulepreload list and import map and the title-idle prewarm (D-02); the title with Play, Behind the game (stub) and Settings (D-22); `tests/e2e/walk.spec.js`, `webgl-off.spec.js` (D-24), `a11y.spec.js` first half (reduced motion on, audio never enabled, keyboard only, den to the pond).

Lift: `explore-pointers`, `quality`, `controller`; `valley.js` read only for how the old Vision drew the trail.

Gate: a player walks from the den to the prison yard with Vision on, on all three projects, no console error; the phone projects show the four verb buttons and the three chrome buttons and a stick; WebGL-off shows the still, the reason, the reload button and the Field Notes text link; the keyboard-only and reduced-motion walk passes; the README controls fragment is generated and current; the Vision overlay's colour pairs pass a contrast check recorded in `docs/a11y.md`.

### M4a — The den beat, the step table and saves in play (2 days)

Tasks: `content/steps.js` with steps 1–7 of §3.1 and `sim/goals.js` with destination derived from the table (D-06); the escort slice ported from `roam.js` into `sim/companion.js` (follow, accompany, the 54 m snap) and the station plate; `content/characters.js`; `tests/content.test.js`; `tools/steps-diagram.mjs`; coach cards from the bindings table shown once per verb and persisted in settings; `shell/journal.js` over `sim/journal.js` with the first six Field Notes of §3.2 (D-17, D-39); save and resume from the shell with the D-40 dialog; the pause menu with Settings and a Behind-the-game stub.

Lift: the `roam.js` escort slice; `relay.js` as reference for the station target; `journal.js` only as a reference for badges to drop.

Gate: `tests/act1.test.js` drives the bot from spawn through steps 1–7 headlessly and asserts each `arrived` fires in order with no step skipped, the break-through costs warmth and the escort refuses thin ice; reload mid-escort resumes in place; `tests/e2e/den.spec.js` plays the beat in real time on all three projects with coach cards appearing once; the content and notes tests are green with six sourced notes; `docs/steps.md` is generated.

### M4b — Three relays, the route choice, the end card: v0.1 (2 days)

Tasks: steps 8–12 of §3.1; the lake core "listen" with the hum ripple and caption, the sled parked at the den, the sled-versus-trail choice with `thickness()` live and a stress meter, the warmed cable (D-46); downtown "track"; Rib Mountain "pace"; the three relay pips any order; the end card with the player's own run (sim steps, path length, peak ice stress, relay order, minutes) and its buttons per §3.1; "Resume" on the title; Behind the game first pass with the step-table demo, `stats.json` and the steps diagram (D-23); Timber's 60 lines curated (D-18); `shell/testhook.js` (D-48); `tests/e2e/act1.spec.js` and the second half of `a11y.spec.js`.

Lift: the lake, city and mountain approach rules from `roam.js`; `cinema.js` for the summit shot.

Gate: the bot finishes the first act in all six relay orders in `tests/act1.test.js`; `tests/e2e/act1.spec.js` plays the den beat for real and the rest through the hook on all three projects, under 4 minutes each, no console error, end-card numbers equal to the sim counters; `a11y.spec.js` finishes the act with reduced motion and no audio; CI green. With approval: push and tag `v0.1`, publish to Pages (after O-12), run the D-41 stranger test and record it in §8 before M5 starts.

### M5 — The Conover coda, Field Notes complete, Behind the game (2 days)

Tasks: `content/conover.js` plus `sim/lights.js` from `winter-lights.js`, the illustrated steps from `winter-prints.js` as the default presentation, and `render/conover.js` from `winter-landscape` and `conover` if the session allows (both already on the lifted light chain); the fiction label, sources and the official park link exactly as OLD does them (O-3); the hand-off from the end card ("North: Conover" appears from v0.2); the three remaining Behind-the-game demos (A* over the map, the thickness curve, the migration ladder); `docs/provenance.md` complete; README stills regenerated from the new build.

Lift: `winter-lights.js`, `winter-prints.js`, `journey.js`, `journey-land.js` as logic; `winter-tour.js` as a reference for the stage order only; `winter-landscape.js`, `conover.js` for the scene; the Conover sources from `docs/tourism/*.md` into `docs/sources.md` with review dates.

Gate: the bot walks the coda in at most 1,200 sim steps with "Finish now" available from the first stage; `tests/e2e/coda.spec.js` reaches the official link with reduced motion; every History note in Conover has a source and a D-39 review date; Behind the game's four demos run against the real modules in a Node test and in the browser; the provenance test is green. With approval: publish, then run the roadmap's pilot on the coda (O-8) and record the three questions' answers in §8; the pilot informs Chapter 2 and does not block M6.

### M6 — Polish and release: v0.2 (1.5 days)

Tasks: audio per D-25 with captions in `shell/audio.js`; Gentle winter; follow camera and graphics presets in Settings; a Firefox pass against `docs/firefox-pass.md`; `npm run lighthouse` (`npx --yes lighthouse@12 <preview-url> --preset=desktop --output=json`, version recorded) with the report summarised in §8; the owner's real-device check (D-45); README at 60 lines with a GIF, "play it in a minute", three ADR-style decisions and a postmortem section (what the seven-day build taught, what was cut and why, with a link to the design review); `SECURITY.md`; Dependabot; the `v0.2` tag.

Gate: `npm run check` green; all three CI jobs green; Lighthouse performance, accessibility and best practices at 95 or better on the preview; the forbidden, notes, content, graph, style, budget and provenance tests all green; the README controls fragment current; the Firefox checklist signed in §8. With approval: push, tag `v0.2`, publish.

### M7a onward — Chapter 2, one town per session (1.5 to 2 days each)

M7a: the Wausau outings, the Missing Angler (whiteout escort) and Last Call (poles and transformer), lifted as content plus the escort rule, with `say()` injected and no roast lines. M7b: Merrill and the mill governor as a lead chain. M7c: Tomahawk and Minocqua. M7d: Rhinelander, the "wake the Hodag" clues and howl, the Hodag as an answered howl rather than a fight. M7e: Eagle River ice gates and Boulder Junction tracks. M7f: Conover levers (lifted from `expeditions.js`) and Land O' Lakes. Each session: one content pack, at most one new sim rule, its own notes with sources, the bot test extended, one e2e scene, a §8 entry. Distance, cold and light do the remoteness: towns further apart, fewer lit windows, later light.

### Stretch

S1 Challenges door: `combat.js` and the boss framework from `patrol.js` lifted behind an opt-in shelf, the rail warden and the Hodag with a no-combat resolution each. S2 Canvas fallback, written small over the lifted sim. S3 The awakening film from `render-opening.js` and `atmosphere.js`, as a skippable title plate and a social clip. S4 In-game feedback through the Cloudflare worker, only with a retention note and the owner's account. S5 Sandbox door: sled trails, ice fishing and darts lifted as "Linger" activities after the first act. S6 Shared howls over `server.js`. S7 Seasons.

### 3.1 First act script

Coordinates are OLD's. Captions are Timber's, chosen from the D-18 situation decks; the text below is the objective line unless marked. Every step has a reduced-motion variant of its effect and a caption for its sound.

| # | id | Enter when | Objective line | Prompt / teach | Companion | Soft failure | Arrived when |
|---|---|---|---|---|---|---|---|
| 1 | `wake` | new game, at (0,22) | First light. The den is quiet. | Move card (stick or WASD) | absent | none | moved 5 m |
| 2 | `scent` | after 1 | Birch is gone. Her scent runs north. | Vision card: hold to see the trail; fresh ribbon across the pond | absent | none | within 8 m of the south shore |
| 3 | `ice` | after 2 | The straight line is dark. Find the thick edge. | thin-ice card: dark and hatched means thin | absent | break-through: splash, wet coat, warmth −25, respawn on the south shore, caption from the break-through deck | on the north shore, at or past z = −15 |
| 4 | `found` | after 3, within 10 m of (0,−26) | She's here, iced to the brass. | Hold Vision: her cells are dark; a dead cable runs east | still | none | Vision held on her for 2 s |
| 5 | `call` | after 4 | Call her. | Howl card: three notes | answers one note; eyes flicker (caption: "one note back, faint") | none | howl within 12 m of her |
| 6 | `plate` | after 5 | Power runs from the Signal station. Follow the cable. | at (38,−12): Step on the plate | still | none | plate pressed; the cable lights, she thaws over 3 s and stands |
| 7 | `home` | after 6 | Take her home. | none | `follow`; `refuse` at the dark ice (caption: "she won't step there") | if the player crosses the thin spot she waits on the far side until he returns | both within 8 m of the den (0,30); checkpoint saved; sled and relays unlock |
| 8 | `lake-listen` | after 7; any order; or when she `notice`s toward (9,−158) within 60 m | Something hums under the lake. | Hold Vision to listen: ripple rings grow toward the core (caption: "a low hum, rising"); sled card at the den; the stress meter while on ice | `notice`, then `follow`; `refuse` below 8 cm | sled fracture: respawn at the last anchor, wet coat, warmth −25 | interact at the core; relay lit; the warmed cable appears (D-46) |
| 9 | `city-track` | after 7; any order; near (176,−336) | Fresh prints in the square. Track them to the plates. | Vision shows prints aged by colour; two plates | `notice` toward the second plate | none | both plates pressed; relay lit |
| 10 | `mountain-pace` | after 7; any order; near (−204,−308) | Keep pace with her to the summit. | none | `scout` ahead; waits if the player falls more than 12 m behind | none | at the summit with her within 12 m, then Howl: the valley lights |
| 11 | `lit` | all three relays | Wausau is lit. | none | sits | none | 4 s |
| 12 | `end` | after 11 | end card | Play again · Behind the game · (v0.2) North: Conover · Made by (O-10) | — | — | — |

The end card shows: sim steps, path length in metres, peak ice stress, relay order, minutes played, break-throughs. In v0.1 the "North: Conover" button is hidden, not disabled.

### 3.2 The first six Field Notes

| id | kind | Place | Topic | Candidate source |
|---|---|---|---|---|
| `rib-quartzite` | Nature | Rib Mountain | the quartzite and its age | Wisconsin Geological and Natural History Survey, Rib Mountain page |
| `river-ice` | Nature | the river | why moving water freezes last | Wisconsin DNR ice-safety guidance |
| `ice-thickness` | Nature | the lake | thickness and what carries a walker, a sled | Wisconsin DNR ice-thickness table |
| `deer-yards` | Nature | the forest | where white-tailed deer winter and why wind matters | Wisconsin DNR deer wintering guidance |
| `wausau-name` | History | downtown | the name's origin | Marathon County Historical Society |
| `birch-brass` | Timber | the den | why the pack is brass (fiction, labelled) | none; `fiction: true` |

## 4. Test harness details

- `npm test` is `node --test "tests/**/*.test.js"` on Node 24, no DOM, no browser. Sim modules are pure ES modules over the state object. Browser globals are stubbed on `globalThis` per test and restored, the way OLD's `journey.test.js` and `weapons.test.js` do it.
- `tests/fixture.js` and `tests/bot.js` per D-52. The bot is also used by `tools/stats.mjs` to report first-act length in sim steps.
- `tests/graph.test.js` parses every `import` in `site/` and asserts: no cycles (Tarjan), the D-04 layer rule and path check, the D-31 closure budgets.
- `tests/forbidden.test.js` per D-19. `tests/content.test.js` per D-06. `tests/notes.test.js` per D-17. `tests/style.test.js` per D-30. `tests/budget.test.js` per D-31. `tests/provenance.test.js` per D-28.
- `tests/e2e/` under `@playwright/test` with three projects (D-26). CI runs `unit`, `e2e-desktop`, `e2e-phone`. Locally `npm run test:e2e -- --project=phone-portrait`.
- `tests/golden/`: `region.json` (20 points), `thickness.json` (the cycle table), `wolf.json` (GLB hashes).
- Firefox is a manual pass against `docs/firefox-pass.md`, recorded in §8 at M6, as in OLD.

## 5. Risks and mitigations

| Risk | Mitigation |
|---|---|
| The quiet loop is a hypothesis; nobody has played it; the first stranger sees it at about day 11 | M2a's headless rules are built before any art; D-41 is a real pass condition; a fail sends the work back to the senses and soft failures, not to content; the owner can play the M3b build on day 8 and say so |
| The region body rewrite changes terrain | The 20-point golden test is recorded from OLD before the prune and must pass after |
| Lifting render modules changes the look | M3a's stills are compared with the two reference stills and the judgement is written down |
| The sled `rideStep` rewrite loses a surface rule | The sled cases of `free-ride.test.js` are rewritten on the fixture and run before any branch is deleted |
| The wolf GLB loader breaks if a mesh name changes | D-09 forbids renames; D-50 pins the export |
| Save migration mistakes strand players | D-07 and D-40; six save tests; the key is new so OLD saves are never read |
| The forbidden-content test is bypassed by a misspelling or an image | It is a backstop; the control is D-29 and the content review at every gate; D-43 scans assets |
| Dropping Canvas loses visitors on locked-down or old browsers, the likeliest hiring-manager case | D-24 shows the hero, the reason and the Field Notes as text; S2 if the stranger test or the owner's contacts show the audience is real |
| Scope creep from the 85 percent of OLD that is not carried | §3 names what is lifted per milestone; anything else is a stretch item with a letter, and stretch items are not started before `v0.2` |
| The no-bundler choice stays slow | D-31 budgets are asserted; D-54 is measured, not guessed; if the first-paint budget cannot be met, D-02 is revisited as a decision |
| Conover content references a real fire department and real businesses | O-3; the fiction label and official link stay; stills are regenerated without the name on the truck; no partner outreach before the M5 pilot and the owner's review |
| Software-rendered Chromium in CI is slow | D-48 limits real-time play to the den beat; per-spec timeout 4 minutes; `--enable-unsafe-swiftshader` |
| Audio arrives last and "listen" is designed around it | D-25's visual twin is built in M3b and M4b; audio in M6 only adds the hum |
| The old repository's public content outlives the new one's launch | O-12 puts the old privacy pass before the `v0.1` publish |

## 6. Session protocol

1. `nvm use`. Snapshot OLD per D-55 (`touch` a session marker in the scratchpad, record `git -C OLD status --porcelain`). Read §8 and the last gate. Read the milestone's Tasks, Lift and Gate.
2. Write or port the tests for the session first on `tests/fixture.js`; run them red.
3. Port the named OLD files with `cp` from the OLD path, reformat to D-30 as part of the port, cut the named imports per D-51, and run the graph test before anything else.
4. Build the session's sim rules, then the render or shell work, then the e2e spec.
5. Run `npm run check` (tests, graph, forbidden, style, budget, provenance, asset scan, gitleaks, manifest freshness, and from M3b the README fragment).
6. Record the gate in §8 with the commands and the counts. Record any deviation from a decision as a new D-number.
7. Ask before pushing, tagging or publishing. Never force-push.
8. Re-run the D-55 check and write "OLD unchanged" (or what changed and why) into the §8 entry.

## 7. Approval points, in order

1. O-1, O-2 and O-13 before M0's repository creation; the private forbidden list with the owner present (D-49).
2. M0: create `NorthwoodsCode/up-north` on GitHub, first push, placeholder publish.
3. O-12: the old repository's privacy pass, before step 4.
4. M4b: push, tag `v0.1`, publish, recruit three strangers (D-41).
5. M5: publish, run the coda pilot.
6. M6: push, tag `v0.2`, publish; Lighthouse and the real-device check recorded.
7. Each Chapter 2 town: push and publish.

## 8. Milestone record

### M0 — Skeleton and pipeline (2026-12-24) — gate passed; pushed and published

Repository `~/code/repos/up-north`, branch renamed `master` → `main` before the first commit. Node 24.24.0 via the explicit nvm PATH prefix (the PATH `node` is 20 and shadows nvm; recorded in §1.2). npm registry checked 2026-12-24: `@playwright/test` latest 1.66.1 wants Chromium build 1260; pinned 1.66.0 exactly, which uses the installed build 1259, so no browser download. Only dev dependency; lockfile has three packages.

Built: the D-03 layout; `package.json` with the nine scripts (`export:wolf` is an honest stub that exits 1 until M2b); `.nvmrc`, `.npmrc` (`engine-strict`), `.gitignore`; README (39 lines) with the controls markers and the AI-disclosure paragraph; `CLAUDE.md` (Appendix A plus the PATH line); `SECURITY.md`; `THIRD_PARTY.md`; `docs/provenance.md` with a row per asset, a "to be added" table and a data-sources table; sanitised `docs/build-plan.md` and `docs/design-review.md` regenerated by a script from the originals (D-34, D-56); the private list (19 tokens, mode 0600) and `tests/forbidden.sha256`; `tools/forbid.mjs`, `graph.mjs`, `manifest.mjs`, `stats.mjs`, `scan-assets.mjs` (gunzips `.gz` before the string pass); the five invariant tests plus a dynamic-import parser test; `.gitleaks.toml` (default rules, an allowlist for the hash file, lockfile, vendor and assets, and a regex for the documented save-key names); `check.yml` (three matrix jobs on Node from `.nvmrc`, Playwright Chromium install in the e2e jobs, `gitleaks dir` in `npm run check` plus `gitleaks git` over full history, publish only on `workflow_dispatch` with the branch-moved guard, `push-checks.mjs`, SHA stamp and Pages deploy; action majors as OLD's proven v6/v6/v5/v5; gitleaks 8.30.1 tarball sha256 matches the official checksums file); `dependabot.yml`; `playwright.config.js` with the three projects; `tests/e2e/smoke.spec.js`; the placeholder title (`index.html` with the modulepreload markers, import map and build meta; `main.js` → `shell/title.js` reading `content/stats.json`; `style.css` with the three fonts).

Lifted and reformatted with a token-stream-preserving formatter: `seed`, `quality` → sim; `util` (`clamp`) and `howl` (seven codec names) split from `mechanics`; `geography`, `sled-trails`, `conover-layout`, `timber-lines`, `characters` (new) → content; `winter-rescue` → render (it is a Three.js builder, not data: §1.3 and Appendix B amended); `almanac`, `scene-frame`, `controller` → shell (almanac paints a canvas); vendored three r0.180.0 with the three licence texts; the three fonts and `mark.svg`; `server.js` trimmed to the static server. Ported tests: `geography`, `sled-trails` (data cases), `timber-lines` (line checks), `howl` (codec cases), each with an origin header. Data exports deep-equal OLD's except the D-56 changes.

Gate: on a clean copy (rsync without `node_modules`), `npm ci --ignore-scripts && npm run check` exit 0: 22 unit tests, 21 pass, 1 skipped by design (the explore-entry closure until M3a); scan-assets 4 files ok; manifest fresh (2 modules, 798 bytes); gitleaks no leaks. `npx playwright test`: 3 passed (desktop, phone-portrait, phone-landscape). `npm start` serves `/`, `/main.js`, `/content/stats.json` with correct MIME; traversal 404, POST 405. Style sweep: no line over 140. 64 files staged. Reviewed by two read-only critics (gate reproduction; privacy and rights): both "passed with fixes needed"; every finding applied or recorded (D-04, D-19, D-27 amended; D-56 added; tone and dead-system captions deferred to the D-18 curation at M4b; provenance data-sources rows pending at M5; the public docs stripped of commit hashes, URLs and file-and-line pointers).

Deviations recorded: D-04 (content may import content; dynamic imports count for layer and cycle checks), D-26 (`node --test` glob), D-56. Approval points 2 and 3 were taken the same day (next paragraph but one). OLD unchanged at the local gate: `git status --porcelain` identical to the session-start snapshot; no file under OLD or its `.git` newer than the session marker (D-55). Two builder agents ran a read-only `git status` inside OLD before D-55 was clarified to allow read-only queries; nothing was written.

Owner decisions at the gate (2026-12-24): MIT license with the handle as holder (O-2); commits use the GitHub noreply address (D-57); Todd, Cal and Ben confirmed as invented names. Still owed: the tone line for the captions at M4b; the fire-station sign and the Conover layout sources at M5.

Push and publish (2026-12-24, on the owner's go-ahead): the first commit was amended to the noreply author (D-57) and to carry `LICENSE`, the README licence section, `"license": "MIT"` in `package.json` and the provenance row, so `main` holds one commit, `e98d463`, 65 files; `git log` shows a single author address and it is the noreply one. `gh repo create NorthwoodsCode/up-north --public --source . --remote origin --push`, then Pages enabled by API with the Actions build source and the homepage set to the Pages URL. The push run of `check.yml` (run 51684772263) was green in 32 s: unit 8 s, e2e-desktop 24 s, e2e-phone 25 s, publish skipped as designed; the workflow had never run on a runner before and needed no fix. `gh workflow run check.yml -f publish=true` (run 51684910062): the three checks green again, then the publish job in 27 s (branch-moved guard, wait for the push run, SHA stamp, upload, deploy), 1 min 25 s in all. Live check: `https://northwoodscode.github.io/up-north/` returns 200 with `<meta name="build" content="e98d463">` and the title "Up North"; `main.js`, the vendored three module, `content/stats.json`, `manifest.json` and `assets/mark.svg` all 200; GitHub detects the licence as MIT. OLD unchanged after the deploy: status identical to the session-start snapshot, no file under OLD or its `.git` newer than the marker, index and HEAD untouched. One wrinkle: the `.git` directory inode itself showed a newer mtime, because a plain `git status` creates and removes a transient `index.lock` even when it writes nothing; D-55 queries now pass `--no-optional-locks` and the file check uses `find -type f`.

### M<n> — <title> (<date>) — gate passed | not passed

Commands run, counts, deviations, owner notes, playtest notes, D-38 numbers that changed, "OLD unchanged" per D-55.

(Record the npm registry date and the `@playwright/test` version at M0; D-54 at M3a; the D-41 result after M4b; the pilot answers after M5; Lighthouse, Firefox and the real-device result at M6.)

## 9. Effort estimate

| Milestone | Developer-days | Notes |
|---|---|---|
| M0 | 1 | Scaffolding, the invariant tests, the sanitised docs |
| M1 | 2 | The region body rewrite behind the golden test; state, save, fixture |
| M2a | 2 | The sled rewrite and the three new rules |
| M2b | 1.5 | The light cut, the rig's import paths, the golden export |
| M3a | 1.5 | The world renders; the closure is measured |
| M3b | 1.5 | Shell, HUD, Vision overlay, e2e harness |
| M4a | 2 | Step table, escort slice, the den beat, save UX |
| M4b | 2 | Three relays, route choice, end card, `v0.1` |
| M5 | 2 | Coda, notes, Behind the game |
| M6 | 1.5 | Audio, polish, README, `v0.2` |
| Total to v0.2 | 17 | Plus the owner's two playtest rounds and the old repository's privacy pass |
| M7 per town | 1.5 to 2 | Six sessions for the full Chapter 2 |

## 10. What the critic review changed (2026-12-24)

Two read-only critics checked the first draft against OLD's files. Verified corrections folded in: the light injection is one import, not ten modules (D-08); the wolf rig needs import paths only (D-09); the carried GLBs are stale against the rig, so the gate pins a fresh export (D-50); `node --test` needs a glob on Node 24 (D-26); OLD's tests all drive `roam.js`, so a fixture is built first and each test is mapped (D-52, D-53, Appendix D); the region prune is a body rewrite behind a golden test (M1); `free-ride` is a `rideStep` rewrite, not a trim (M2a); the rig's render dependencies moved before it (M2b); the first act's cast, order and script are written down (D-36, D-37, §3.1); the Vision overlay has a milestone (M3b); the real-time e2e drive is replaced by den beat plus hook (D-48); the design docs are sanitised before they enter the public repo (D-34); accessibility, WebGL-off and save UX have tests from the milestone that builds them (D-20, D-24, D-40); the stranger test has a pass condition (D-41); the silently dropped review items are listed (§2.1); the estimate rose from 13.5 to 17 days.

## Appendix A — CLAUDE.md to create at M0

```
# Up North

A quiet Wisconsin-winter game about a brass-jointed wolf who reads the land. No bundler; native ES modules under site/; Three.js vendored; the simulation runs without a DOM.

## Hard rules
- Run `nvm use` first. Node 24 only.
- No real person, business, residence or private detail in content, code, docs, assets or commits. All characters are fictional and say so in content/characters.js. tests/forbidden.test.js and tools/scan-assets.mjs are backstops, not the rule.
- No weapons, timers, gambling or precision jumps on the default path. Challenges are opt-in and behind a door.
- Every History or Nature note has a source and a review date. Folklore names its teller. Timber's story is labelled fiction.
- Layer rule: content imports util only; sim imports sim and content; render imports sim, content and three; shell imports anything; nothing imports shell or main.js. No cycles. tests/graph.test.js enforces it.
- Saves carry {v}. Never reject a save without backing it up first. Never write while a load is rejected.
- Every effect has a reduced-motion variant and every sound a caption, on the day it is built.
- The old repository at ~/code/repos/new-northwoods/northwoods is read-only: copy out of it, never write, install, run or commit inside it (D-55).
- Lifted code from the old repository is reformatted on port and never copied with its imports intact. Ported tests name their origin in a header comment.

## Architecture
site/content (data), site/sim (DOM-free rules and state), site/render (Three.js builders, render/wolf for the rig), site/shell (DOM, input, HUD, audio, the ?test=1 hook), tools/ (manifest, stats, forbid, scan-assets, export-wolf, steps-diagram), tests/ (node:test for sim and content on tests/fixture.js, @playwright/test under tests/e2e, golden files under tests/golden).

## Commands
nvm use · npm start · npm test · npm run test:e2e · npm run check · npm run manifest · npm run stats · npm run export:wolf · npm run scan

## Working agreement
One milestone per session from docs/build-plan.md. Tests first, on the fixture. Gate recorded in §8 before the next milestone. Ask before push, tag or publish. Keep the README under 60 lines.
```

## Appendix B — Lift map

| OLD path (`site/lib/` unless noted) | New path | Action |
|---|---|---|
| seed, quality | `sim/` | copy, reformat |
| geography, sled-trails, conover-layout, timber-lines | `content/` | copy, reformat; timber-lines curated to 60 lines in 12 situations (D-18) |
| winter-rescue | `render/winter-rescue.js` | copy, reformat; it is a Three.js builder, not data (found at M0) |
| almanac, scene-frame, controller | `shell/` | copy, reformat; almanac paints a canvas, so it is not sim (found at M0) |
| feedback-data, feedback | — | not carried (D-32) |
| mechanics | `sim/util.js`, `sim/howl.js`, `render/wolf/pose.js` | split; arcade run and weapon table not carried (D-51) |
| region, habitats, downtown, roads, waystations | `sim/region.js` and siblings | body rewrite to Wausau behind `tests/golden/region.json`; waystations loses frontier and lakeland |
| outing-sites, weston, junction, ramps, frontier, town-sites, lakeland | — | not carried; their references in region, travel and waystations are deleted (D-51) |
| navigation, travel, gps, minimap | `sim/` | travel owns the Wausau cracks; gps trimmed to four imports; minimap pure exports only |
| winter | `sim/winter.js` | cut outings, town-sites, snow-jobs, reputation imports and their hooks; `conditions(minutes)` kept |
| winter-light, moonlight, optics, environment, ice | `render/` | `shadowRay(sky)`; two callers updated; nothing else changes |
| trail | `render/trail.js` | `companions` slice only; `obstacles` deleted with the course |
| wolf, forge, motion, head, anatomy, coat, pelt, model, cinema | `render/wolf/` | import paths only; mesh names unchanged; pose helpers from mechanics |
| snowmobile, drift, suspension, fleet, free-ride | `sim/sled.js` and siblings | fleet one row; free-ride's four blocks lifted, `rideStep` rewritten |
| deer, sightings, wildlife, forest-fauna | `sim/` and `render/` | add the wind rule |
| roam | `sim/companion.js` (escort slice, about 200 lines) | the rest is replaced by `sim/goals.js` over `content/steps.js` |
| relay | — | reference for the station target; re-skinned as steps 6, 8, 9, 10 |
| outings (Missing Angler), district (Last Call), expeditions (Conover levers) | `content/` in M7 | slices only; `say()` injected |
| winter-lights, winter-prints, journey, journey-land, winter-landscape, conover | `sim/lights.js`, `content/conover.js`, `render/conover.js` | M5; journey-land needs the sled spec from M2a |
| wilderness, forest, conifers, banks, wausau, powder, snowfall, winter-ice | `render/` | course imports and `trail.obstacles` cut; `settlement.batch` → `render/batch.js`; `weapons.glow` → constant; lakeland and northern waystations cut |
| explore-pointers | `shell/input.js` | reference |
| sound | `shell/audio.js` | opt-in, captions; imports `render/wolf/motion.js` (allowed: shell imports anything) |
| valley, world, software, explorer, atlas | — | rewritten small (`render/world.js`, `shell/explore.js`, Map pane) |
| `tests/browser.js`, `tests/ci.test.js` | — | retired; `@playwright/test` and a new `tests/ci.test.js` for the renamed push-checks |
| everything in §1.3 "not carried" | — | stays in OLD |
| `scripts/export-wolf.js`, `sculpt.py`, `surfaces.js`, `server.js`, `check.yml`, `push-checks.mjs` | `tools/`, root, `.github/` | parametrised |
| assets per §1.4 | `site/assets/`, `art/sculpt.json.gz` | carry list only; GLBs re-exported at M2b |

## Appendix C — Forbidden content handling

The private list of sensitive words and word pairs lives at `~/code/private/up-north-forbidden.txt`, one lowercase token per line, bigrams joined with a single space, mode 0600, never in any repository. `tools/forbid.mjs` reads it and writes `tests/forbidden.sha256`, one SHA-256 per token. `tests/forbidden.test.js` lowercases every file under `site/content`, `site/shell`, `README.md` and `docs/`, splits on non-letters, hashes every unigram and every adjacent bigram, and fails on a match. `tools/scan-assets.mjs` does the same over printable strings in every file under `site/assets` and `art/`. Changing the list is an owner action recorded in §8 without quoting the tokens.

## Appendix D — Test porting map

"Keep" is the assertions carried; "drop" is said so the loss is deliberate. Every ported file is rewritten on `tests/fixture.js` (D-52) and names its OLD origin in a header comment.

| OLD test | OLD imports to lose | Keep | Drop | Milestone |
|---|---|---|---|---|
| geography.test.js | lakeland, journey, roads | the geography data cases | the journey and lakeland cases | M0 |
| sled-trails.test.js | roam, ufo, woodland, journal, valley, three | the trail data and width cases | the roam-driven and journal cases | M0 (data), M2a (ride) |
| timber.test.js | roam, chatter, overheard, valley, pelt | the line checks (M0); the rig and pelt checks (M2b) | the chatter and overheard cases | M0, M2b |
| mechanics.test.js | ice, wolf | the howl codec cases (M0); the wolf cases (M2b) | `startRun`, `advanceRun`, `racePose`, `obstaclePose`, `pressureMarks` arcade cases | M0, M2b |
| gps.test.js | roam, free-ride, fleet | `gpsPath`, `minRange`, `autoRange`, `zoomRange` | vehicle and boat cases | M1 |
| habitats.test.js | outfit, woodland, valley | ground and region cases | outfit cases | M1 |
| downtown.test.js | roam | the streets, lots and square geometry | the roam-driven cases | M1 |
| winter.test.js | roam | the clock and forecast cases; the thin-ice cases | the jobs and reputation cases | M1 |
| drift.test.js | roam, fleet | the drift physics cases, sled row only | other vehicle rows | M2a |
| free-ride.test.js | roam, frontier, lakeland, navigation | `surface()`, the thin-ice branch, mount and recover, save and load, with Wausau coordinates | plow, boat, air, train, traffic cases | M2a |
| fleet.test.js | roam | the sled row | the other 18 rows | M2a |
| backcountry.test.js | roam, combat | the deer cases | the combat cases (S1) | M2a |
| realism.test.js | ice, trail, banks | the wolf pose and fur cases; `banks` shape cases | race-pose cases | M2b |
| expedition.test.js | roam | the relay site and summit-distance cases, re-keyed to steps 8–10 | the weapon lock cases | M4b |
| outings.test.js | weston, the household art module | the Missing Angler cases | the household cases | M7a |
| district.test.js | town-sites | the Last Call cases with `say()` stubbed | the chatter cases | M7a |
| winter-lights.test.js, journey.test.js | — | all (they stub `localStorage` already) | none | M5 |
| casino, darts, fishing, steam, takeover, traffic, stunts, vehicle-impacts, locals, living, highway, deer-camp, junction, patrol, roam, journal, weapons, ci, browser | — | none | all (not carried) | — |
