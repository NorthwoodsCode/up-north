Sanitised public copy of ~/code/plans/northwoods-review-2026-12-24/review.md, 2026-12-24; names, addresses and pointers to the old private content replaced by roles per D-34 and D-56.

# Northwoods — Wake the Pack: read-only review and the better version

Date: 2026-12-24. Repo: ~/code/repos/new-northwoods/northwoods (a public repository with a public Pages site). No file in the repo was changed by this review.

Method: inline scouting, then three workflows: six read-only readers (one per gameplay layer), four independent redesign proposals scored by two judges, and two adversarial verifiers over the 24 factual claims this document cites. 11 claims confirmed, 13 confirmed with small corrections (folded in below), 0 refuted. File:line references are relative to the repo root and were checked against the code on 2026-12-24.

## 1. Verdict

The parts are better than the game. In seven days (69 commits, 2026-12-18 to 2026-12-24) the author built a 32,215-line, 168-module open world with a tuned snowmobile, two well-authored boss fights, a working tourism walk, genuinely funny regional writing and a serious test suite. But the game that wraps them has no single identity, a core loop with no decisions and no failure, a dead end between its two campaign halves, and a first minute that asks for an untaught verb. It also ships named real people and house-level directions to a residential street in a public build.

The better version is one game with one door and one verb: a quiet Wisconsin-winter wolf game whose first act is a finished ten minutes in Wausau built from the existing relay arc, where the wolf's senses (Vision, scent, howl, the companion who notices first, thin ice, the clock) create route and timing decisions instead of pointing at the next marker; a 90-second Conover coda with a real place to visit; the sandbox kept alive behind one honest door; the engineering made visible from inside the game; and the real-person content removed first. Every step leaves a working game, and the first two days are a fix pass that is worth shipping even if nothing else happens.

## 2. What the game is (facts)

- "A playable engineering portfolio" (README.md:5). Six scenes in site/main.js: wake (title + awakening film), run (48 s arcade lane runner, 16 gates, no link to Explore), explore (open world: lib/explorer.js 912 lines UI, lib/roam.js 871 lines sim), systems (7 résumé pins), pack (howl rhythm + shared howl links), lights (Winter Lights tourism walks).
- Explore campaign: stage 0 melt the frozen white wolf, stages 1–2 approach and escort her to the den, stage 3 repair four relays around Wausau (relay.js); then the North Line, 13 steps (frontier.js:14-28) through Merrill, Tomahawk, Minocqua, Rhinelander, Eagle River, Boulder Junction, Conover and Land O' Lakes to a brass Hodag.
- Content inventory (verified): 21 vehicle types (fleet.js:11-39), 51 parked units, 10 traffic loops; 3 weapons; 3 patrol enemy types + 2 bosses; ice fishing (6 species), 301 darts (4 venues), a casino with 7 tables, 9 rumors, 10 local stories + 20 signs, 7 folklore tales + the Missing Angler + 2 river photos + a Weston tour, 5 detour types, 4 timed events, 12 Pine Junction shops + a bank, 8 steam-gauge puzzles, 10 deer-camp stories, 72 named NPCs × 4 lines, Timber 32 decks / 116 lines, ~40 casino running-gag lines.
- Line buckets (wc -l, site/lib): tourism/learning (winter-*, journey*, conover*) 3,709 (11.5%); portfolio (systems.js + field-log.js) 255 (0.8%); casino + overheard 1,368; vehicles/traffic/combat/stunts/incidents/garage/reputation/snow-jobs 4,208; fishing/darts/junction/deer camp/rumors/stories/chatter/lines/detours/service desk/town life/steam/works 4,714.
- Stated goals (todo.md "What success looks like", all unchecked): a Wausau player recognizes home from the den; a Rhinelander player recognizes the Hodag legend; the journey north feels increasingly remote; a non-visitor finishes wanting to go. docs/todo.md "Explore to learn": routes walkable "without firing, precision jumping, racing a clock or winning a fight". docs/tourism/roadmap.md: first-visit pacing table (succeed in minute 1, real place by minute 3, no timers/combat/audio); Build 5 pilot (5 residents + 5 newcomers) never run; no partner or resident review has happened (docs/tourism/eagle-river-conover.md:111-112).

## 3. Diagnosis (seven findings)

### F1. Three identities, one title screen, no hierarchy
The title has 13 interactive controls (index.html:41-68, 446-453). The primary-styled button is "Mission 1 · Help Conover Fire & Rescue", which opens the Winter Lights tourism scene; "Explore", where the stated success criteria are tested, is secondary; "Wake Timber" is a hold-to-charge that leads to a 20 s film and a 48 s arcade run with a second Explore button behind it. The header reads "the owner · Senior Software Engineer" with a Résumé link. The planning docs choose place-based learning; the README calls it a portfolio; 85% of the code is a sandbox no doc asks for. Each audience meets the other audience's content first.

### F2. The core loop is a corridor
Every campaign beat is: read the objective line, follow the gold scent trail, press E or fire the matching weapon. objective() has 32 return branches (roam.js:148-181); destination() (roam.js:106-115) and prompt() (roam.js:344) are separate priority chains encoding the same ordering. Vision and howl are a GPS toggle: howl shows the A* path for 5 s, Vision keeps it on (navigation.js:152-158, valley.js:693-697). Nothing can fail: a boss hit costs 38% stamina, zero stamina only sets "tired" (combat.js:35-38), walking 38 m from a boss resets it (patrol.js:224-226), a wrong weapon prints "Switch to X" (roam.js:552). Survival is an off-by-default toggle that only touches sprint (patrol.js:30; field-guide.js:154-160; travel.js:50). The companion matters at two pressure plates and one 12 m summit check (relay.js:16). Weather, clock, ice and cold never gate the critical path. The two bosses, the three-lever Conover switch puzzle (expeditions.js:11-20) and the "wake the Hodag" clue-and-howl beat are the only places with decisions. Readers rated the core loop 2/5.

### F3. A dead end between the two halves of the campaign
When the Wausau relay is complete the objective becomes "Wausau lit · Explore the map" (relay.js:46). Nothing starts the North Line. It is reached only by Field guide → Trails → "Track campaign" (field-guide.js:131-134), a "Replay freight run" button (field-guide.js:141) or a restored save (patrol.js:117). selectField has no stage check (patrol.js:135-139), so the line can also be started at stage 0 before the white wolf is freed. A first-time player who finishes the relay has no idea the real campaign and the Hodag finale exist. The 13-step line is 2.6 km of straight legs on stops alone, about 2.8 km with the intermediate gate, clue and pump waypoints, at 5.5 m/s walking; fast travel to a northern town needs a prior visit within 32 m (expeditions.js:68-74, 133).

### F4. The first minute asks for an untaught verb and lies about where
Explore starts with Fireball selected (roam.js:93). The objective reads "Find the lost wolf across the lake" until within 36 m, then "Melt the ice with a fireball" (roam.js:180). The player spawns at (0,22), the den is at (0,30), the frozen wolf at (0,-26): 48–56 m away, not across the lake; the lake core is 180 m further. There is no tutorial, coach mark or first-run flag anywhere (grep tutorial/onboard/first-time → nothing). On touch, and on any desktop window ≤810 px, the hint line and all kbd labels are hidden (explore.css:67, 69-71). On foot a phone shows 11 buttons plus a stick; riding shows about 14 controls. About 32 keys are bound on foot and Space/V/T/X/C/Shift change meaning by context (explorer.js:617-654). The map dialog stacks 9 panes with self-relabelling toggles and no pane state (explorer.js:122-150); "Town", "Town stops" and "Town locations" are three different things.

### F5. Breadth without consequence
Twenty-one vehicles, of which about seven are pure speed/mass/turn variants and the heavy ones ignore surface limits (free-ride.js:393-408); only the snowmobile is fully tuned (7 surface records, thin-ice stress and fracture, powder ruts, boost, drift with counter-steer: free-ride.js:379-405, 471-480; snowmobile.js:15-16; drift.js:5-66), and its drift metres are display-only. A readable damage ladder (dent → speed loss → fire → blast → fire crew) is erased by a free, instant Recover key (free-ride.js:372-377). Reputation (−6..12) buys a 10–20% parts discount, one extra detour type at ≥8 and a sheriff warning below 0 (reputation.js:30-33; detours.js:91; chatter.js:309). Seven currencies: XP gates four craft blueprints and a forage bump (outfit.js:30-38, 82); the bank is a $10 transfer read by nothing (junction.js:64-69); casino chips refill free (casino.js:107-110). About 55 one-shot "press E to ask, press E to act" beats; four timed events including a Guardian circuit whose clock shrinks to 50 s (events.js:24-26), against the docs' own "no racing a clock". Nothing optional feeds the campaign except finished expeditions skipping chapters (patrol.js:53-58) and gears buying four upgrades.

### F6. Brand and privacy risk in a public build
Shipped in client code on a public site and in public git history (in the old repository's public history): a real counselling office with a licensed-profession title on a real street in Wausau and a "Talk to" panel for a named greeter with a portrait (two town modules); greeters, two adults and a dog, drawn as distinct characters on the household's street (two area modules), with a README line giving directions to the house; a recurring casino host a named casino host (two casino modules); the author's email hard-coded in the title module. RIGHTS.md has a generic likeness clause (lines 3, 13) but no consent or fiction note for any named person. In the same build: six gambling games plus pull-tabs, pedestrian knockdowns (normal hits up to 4 m, a 25% chance of a 17 m arc above 9 m/s: pedestrian-impacts.js:17, 31) with EMS responders and the dispatch line "Yes, that means the wolf" (incidents.js:51). The docs want a Chamber of Commerce to link this build.

### F7. Engineering: strong bones, three structural debts
Strengths: zero import cycles across 168 modules (Tarjan check); 330 node:test cases (2,585 asserts) that run the real simulation without a DOM; a 2,615-line Playwright suite in three CI shards; a Canvas fallback renderer that renders the same state; auto quality tiers; streaming tiles with instancing; careful defensive save validation; docs/architecture.md is a real design record. Debts: (a) one god-state object built by startExplore with ~20 loaders, saved by progress() across ~30 subsystems, restored by resumeExplore (roam.js:82-102, 788-801, 821-871), with stage===2 guards in 20 separate files; (b) saves are one unversioned blob under northwoods.valley.v1 autosaved every 3 s (explorer.js:69, 87-95) with no migration code; any structural mismatch or exception silently starts a new game that the next autosave overwrites, and the .previous backup is written only on Restart/Restore (explorer.js:96-98, 482-489; roam.js:821-831); (c) main.js statically imports explorer.js, so 111 modules / 848 KB of source load on first paint, 90 of them (663 KB) needed only by Explore; zero modulepreload tags; the one dynamic import is world.js (main.js:175). Style: dense comma-chained code with 1–3 letter names and lines up to 400–650 characters in exactly the files a maintainer must edit (roam.js, explorer.js, main.js).

## 4. What is genuinely good (keep)

- The "where do I go" loop: objective line + compass arrow + metres + A* scent trail. Best readability in the game.
- The snowmobile and the thin-ice model. The one vehicle with feel; the strongest "read the land" signal in the code.
- The two boss fights (telegraph, dodge, cover, weapon-per-phase, counter window) and the authored puzzles (Conover levers with a compass-hint solver, ice gates, 7-light switch).
- The place-based stories: Missing Angler (whiteout escort with pathfinding, outings.js:126-157), Last Call (district.js:60-100), the seven tales (sky and timing conditions), the wake-the-Hodag beat, the Hatley deer camp voice.
- The writing. Timber's deadpan captions and the locals' lines are specific and funny ("Tour canceled. Hodag has jury duty."; the Midwest goodbye). This is the repo's real differentiator and every proposal under-served it.
- Winter Lights Mission 1 (winter-tour.js:94-110, 127, 199-204): one tap, untimed, combat-free, reduced-motion safe, skippable, fiction-labelled, with an official "Visit in Real Life" link. It already meets the roadmap pacing table.
- The wolf, the valley art, the weather and the clock (winter.js), the companion, wildlife and the photo mechanic.
- Tests, CI, Canvas fallback, quality tiers, save validation, the 0-cycle module graph.

## 5. The better version

### 5.1 Identity
A quiet Wisconsin-winter game about a brass-jointed wolf who reads the land. For a hiring manager who gives it three to ten minutes, a Chamber visitor on a phone, and a Wausau resident who should recognize home before opening the map. One title, three actions: Play (the first act), Behind the game, Sandbox.

### 5.2 The first act: ten minutes in Wausau, built from the relay arc
- 0:00 Title with three actions and one proof line ("168 modules · 330 tests · 0 import cycles", generated at build). A skippable 20 s awakening ending on the hold-to-wake ring.
- 0:30 Den. The white wolf is frozen 56 m north. The companion-notices beat replaces the fireball: Timber's objective is "Something is wrong on the ice". The player holds Vision and the ice around her reads dark where it is thin (the walker already has thinIceAt, travel.js:16-19); a howl coaxes her loose (existing howl handler); the player leads her off the thin patch by choosing a line. A crack is the first soft failure: wet coat, stamina dip, nothing lost. Existing escort code (roam.js:605-608) carries her home.
- 2:00 "Wausau is dark. Three relays, any order." Three pips with distances (relay.js:28-31 already allows lake and city in either order; free the summit too). Each relay teaches one verb and holds one decision:
  - Lake core: "listen". Hold Vision to hear the hum under the ice and follow it. Route choice: the parked snowmobile across the lake over thin patches (stress meter, fracture, respawn at anchor, all existing) or the packed trail on foot, 40 s longer. Ice thickness becomes a pure function of the existing 3-day clock, so dawn after a clear night is the safe crossing and midday is not.
  - Downtown: "track". Fresh tracks lead to the two pressure plates; the companion must stand on the second (existing). No jam-with-tracers.
  - Rib Mountain: "pace". The companion must be within 12 m at the summit (existing); sprinting ahead wastes the climb. Howl relights the valley.
- 8:30 Radio: "Conover, we need you." The existing 90 s lantern walk as a coda, ending on the Field Note with its fiction label and the official park link.
- 9:30 End card: "You played 9:12. Here is what ran." Path length from s.trail, peak ice stress, the relay order chosen, sim steps. Buttons: Behind the game, Chapter 2, Sandbox, Résumé.
- Chapter 2 auto-starts the North Line (today's dead end becomes a four-line fix: set book.track='line' when relay.lit, gate selectField on stage 3, show one card). Over later releases each northern town is re-cut as a lead chain (notice → read → choose → found thing) rather than a boss; the two bosses stay as opt-in Challenges with a no-combat resolution each (howl sequence for the Hodag's three seals; dispatch the freight with the winch for the warden).

### 5.3 The core loop
Notice (the companion lifts her head, a shadow, disturbed snow, tracks) → Read (Vision shows scent age, thin ice, the wind streamer; wind already exists as s.sky.wind, winter.js:30, and a storm-gated drain in travel.js:49-50) → Choose a line (upwind or downwind of a herd; shore or ice; sled or foot; push on in the dark or wait for dawn) → Move and live with it (a spooked herd loses the lead for a few minutes; a crack wets the coat; a break-through respawns at the last anchor) → Arrive at a found thing (a light restored, a place named, one line in the journal in Timber's voice). Session: 10 minutes for the first act, 12–20 per chapter after.

### 5.4 Keep, cut, quarantine, merge
- Keep in the main world: scent/compass/GPS; companion; snowmobile + plow + tow; weather/clock/forecast; wildlife + photo; Winter Lights; Missing Angler, Last Call, seven tales, Conover levers, wake-the-Hodag; Timber's dry voice; tests, Canvas, quality, validation.
- Cut from the public build and the repository tip: the counseling office and licensed-profession title, the household and the README directions, the named casino host, the pedestrian ragdoll and EMS gag. Decide separately whether to rewrite public history (the content is in pushed commits) and whether to ask the people involved. Keep the email only if it is a deliberate choice for employers; it is a choice, not an accident.
- Remove the casino from the public deploy (keep the code on a branch or an unlisted door if the work matters to the author).
- Quarantine behind the Sandbox door, unchanged: the other 18 vehicle types, traffic takeover, stunts, timed events, arcade run, darts, fishing, deer camp, Pine Junction, steam gauges, plow jobs, roadside calls. Nothing is deleted; the tests that cover them keep running.
- Merge: three journals (Explore, Winter Lights, field log) into one Field Notes with source, review date and History/Nature/Folklore/Timber's-story labels; seven currencies into none in the first act and cash + XP with one earn table in the Sandbox; the 9-pane map into Map, Journal, Settings; "Town/Town stops/Town locations" into one word.
- HUD: a calm layer (objective, bearing, Map, Pause, Interact; Howl, Vision, Sprint, Jump on touch = 6 buttons) and a combat layer that appears only inside an opt-in Challenge.

### 5.5 Engineering spine (what a reviewer opens and says "that is clean")
1. A named step table replacing the 32-branch objective(), destination(), prompt() and the arrival test: each step has id, enter guard, objective text, destination, prompt, arrival test, teach hint, next. Sandbox features register steps by priority. A state diagram generated from the same table.
2. Versioned saves: {v:2}, a migrate() ladder, backup-before-reject, and a toast with "Download backup" instead of a silent reset.
3. A binding table (action, keys, pad, touch label, context) that generates the Controls dialog, coach cards, the kbd badges and a README fragment; input-type detection in JS instead of a 810 px width rule.
4. Lazy Explore: a generated modulepreload list, Explore prewarmed on title idle, world.js stays dynamic.
5. A partner-safe entry proven by a node:test that walks the import graph from the partner entry and fails if casino, weapons, pedestrian-impacts or any named-person module is reachable (the repo already has a 0-cycle graph; this is the same discipline). A second test fails any History/Nature note without a source and review date.
6. First-act content in a data pack with a schema test (relay sites, step text, coach cards, Timber lines).
7. "Behind the game": four live demos computed from real modules (the step table against your save; navigation.js A* over the real map; the thin-ice stress curve from free-ride.js; stats.json), replacing the seven simulated pins (systems.js:20-108, labelled "simulated data" at :132).
8. A 60-line README with a GIF, "play it in a minute", three ADR-style decisions (no bundler; DOM-free sim; step table) and a postmortem: what seven days built, what was cut and why.

## 6. Why this is the better version

- It converts the game's best readability tools from GPS into decisions (F2). The senses, the companion, the ice and the clock already exist; today none of them makes the player choose.
- It is finishable and legible in ten minutes for both real audiences (F1), and the title promises one thing. The hiring manager sees a finished loop with decisions, failure and recovery, then the code that ran it; the Chamber visitor on a phone gets six buttons and a real place by minute nine.
- It closes the dead end (F3) and fixes the first minute (F4) with changes measured in lines, not days.
- It keeps every strong asset (section 4) and removes only what can hurt the author (F6). Quarantine is for play systems; removal is for real people, gambling and the knockdown gag, because a toggle leaves the risk in the repo.
- It turns the engineering debts (F7) into the portfolio's content: the step table, the versioned saves and the import-graph proof are exactly what a senior reviewer wants to find.
- It follows the repo's own planning docs where they are right (no combat, clocks or precision on the default path; one question per stop; a single Field Notes; the pilot test) and overrules them where they are wrong: the arcade run and awakening film should not stand in front of the game, and "the five northern towns" should be earned one release at a time rather than listed.
- Each step leaves a working game, which matters for someone shipping during a job search.

## 7. Build order and gates

0. Days 1–2, baseline fix pass (ship it regardless): remove the named-person content and the README directions; take the casino and the pedestrian launch out of the deploy; fix the stage-0 text and teach the first verb with one coach card; auto-hand-off into the North Line and the stage gate; save version + backup-before-reject; title hierarchy (Play first); modulepreload list. Decide on history rewrite.
1. Day 3, spike: the companion-notices / Vision-reads-ice / howl beat at the frozen wolf. Have three strangers play five minutes. Run the roadmap's Build 5 pilot (5 residents, 5 newcomers) on the existing Mission 1 at zero build cost. If the current game plus the fix pass is enough for them, stop here.
2. Days 4–9: step table; the three relay beats with the listen/track/pace verbs; sled-vs-trail route choice with ice-by-clock; a Playwright test of the first ten minutes.
3. Days 10–13: one Field Notes journal; 3-pane map; 8-key HUD and 6-button touch layout from a binding table.
4. Days 14–17: Sandbox door; content pack; Behind the game; end card; README and postmortem; Canvas and phone smoke tests; CI green.
5. Later, one town per release: re-cut the North Line as lead chains; no-combat boss resolutions; northern towns as discoveries with sources.

Roughly 17–20 developer-days for steps 0–4, with a stop point after every step.

## 8. What it gives up, and risks

Gives up: breadth as a selling point (21 vehicles, casino, 12 shops, 72 named NPCs leave the front door); some comedy that lived in the sandbox; the North Line finale moves out of the first act; feature count.

Risks: the quiet loop is a hypothesis until strangers play it (hence the day-3 gate); the step-table refactor touches the most fragile code (roam.js 49 imports, 400-character lines) and must wrap rather than rewrite; save migration must land before anything changes shape; new Vision rendering needs Canvas parity; the real-person content is already in public history; audio is unaddressed in every proposal although "listen" wants it; mobile is where visitors arrive and must be tested first, not last.

## 9. Appendix A: the four proposals and the judges

| Proposal | Designer judge | Engineering judge | One line |
| --- | --- | --- | --- |
| A Subtract to the core | 7 (rank 1) | 6 (rank 2) | One verb, read the land; cut ~10k lines; wind + scent age; companion notices first |
| B Systemic depth | 5 (rank 4) | 4 (rank 4) | Survival on, fuel, tow, per-town reputation; judged a chore and 25 days optimistic |
| C Place first | 6 (rank 3) | 6 (rank 3) | Build the docs' learning game; partner build proven by import graph; risks a quiz in snow |
| D Portfolio first | 6 (rank 2) | 7 (rank 1) | 9-minute slice from the relay arc; step table; versioned saves; Behind the game |

Both judges converged on the same hybrid: A's beats on D's skeleton with C's safeguards and one function from B. Shared blind spots they named: nobody has playtested; the cheapest baseline was not treated as a competitor; the humor is the differentiator and every proposal cut it; mobile; audio; git history.

## 10. Appendix B: verification corrections applied
den (0,30) and spawn (0,22); lineStops at frontier.js:14-28; objective() has exactly 32 returns; stage===2 in 20 files; route 2.58 km on stops, 2.81 km with sub-waypoints; of 12 vehicles with speed/mass about 7 are pure parameter rows; normal pedestrian hits ≤4 m, rare arc ≤17 m, EMS line at incidents.js:51; reputation also unlocks the cache detour at ≥8 and a sheriff warning below 0; XP also feeds one badge and UI; fish and dart stats are displayed but affect nothing; bank is read by nothing; backup written on Restart and Restore; systems pins have 2–6 states and two small sample computations; README directions at line 113; the feedback worker purges at 180 days, not 90; tourism code is 3,709 lines, casino 1,368.
