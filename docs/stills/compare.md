# Stills compared with OLD's reference views

## Method
- Tool: `npm run stills` (tools/stills.mjs), Playwright Chromium with `--enable-unsafe-swiftshader`, viewport 1280 x 720, JPEG quality 90.
- URLs, on a local static server: `/?explore=1&test=1&quality=High&still=dawn` and `/?explore=1&test=1&quality=High&still=explore`.
- `quality=High` forces tier 3, the desktop hardware default (768 px shadow map, the mirror pass at half size, the tone pass). On a
  software renderer the Auto tier is Low (tier 1), which has no shadow map, no mirror pass and no tone pass, so Auto stills cannot be
  compared with the references, which were captured on hardware.
- The tool waits for `main[data-frame="rendered"]` and two more frames, then saves the screenshot. The JPEGs carry the browser's sRGB
  ICC profile and no EXIF, XMP or comment segment.
- `dawn`: the first clear sunrise of the cycle (minute 1898, day 2 at 07:38: the sun just above the horizon, the gold still high, no snow;
  day 1's sunrise is under snow and minute 330, first light, is still night in this clock), walker at spawn (0, 22) facing south.
  `explore`: the same place at minute 1380, the strongest aurora of the cycle.
- The references are OLD's two stills: third-person views from behind the wolf looking south over the lake toward downtown, the
  ski-hill lights on the left and the tower on the right; one at dawn with a long shadow and pink sky, one at night with aurora and moon.

## Ours
| View | Still |
| --- | --- |
| Dawn | ![dawn](dawn.jpg) |
| Explore (aurora night) | ![explore](explore.jpg) |

## Judgement
Written after looking at both stills next to OLD's two references at the same size, on 2026-12-28.

- Composition: the same. The chase camera stands behind the wolf at spawn looking south over the lake; the towers sit centre-right,
  the lit ski hill with its mast at the left, spruce on both flanks, the crystal clusters on the ice, a deer at the right. The camera
  arm, the field of view and the horizon line fall where OLD's do, so the lifted camera, region and terrain carry the layout.
- Dawn: the pale pink sky, the lit lamps on the hill, the crystals mirrored in the ice and the wolf's cast shadow are all there. Ours
  is a clear sunrise with the sun just above the horizon, so the shadow is shorter and falls left of the wolf, where OLD's reference,
  taken later or higher in its clock, runs long toward the camera. The moon is still up at sunrise here; OLD's shows a faint one too.
- Aurora night: the closer match of the two: the green curtain, the moon, the moonlit shadow running toward the camera, the city
  lights and the mirrored crystals.
- Differences by design: Timber wears his winter coat in both views where OLD's night reference shows the armoured form of its arcade
  mode; the arcade props (vehicles, crates, lane markers) are not carried (D-51); the ground shader no longer paints roads, city
  streets or tyre ruts (OLD's road and city paint; the plan's drop list did not name them, so they are recorded here for the road
  subsystem's render at M3b or M4b); OLD's soft disk shadow under the rig and its inspection depth prepass are not carried; the
  thin-ice stain is always on and weighted by each zone's dip (D-74).
- Tier: both stills are taken at High. On the Auto tier under a software renderer the world draws the Low tier, with no shadow map,
  mirror pass or tone pass; that tier is what the e2e spec exercises, and it is not the look to judge the port by.
- Verdict: the port holds the look. Nothing in the two views reads as a lifting fault; the differences are the clock minute, the
  deliberate drops and the coat.
