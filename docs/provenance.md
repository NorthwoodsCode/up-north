# Provenance

Every shipped asset is listed here with where it came from. Paths are relative to `site/`, except files under `art/`, which are keyed `art/<file>`.

| file | kind | source | tool or author | date | prompt | human edits | licence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `assets/barlow-condensed.woff2` | font | `@fontsource/barlow-condensed` 5.2.6, weight 600, used by the title (subset not recorded in the source repository) | Barlow Project Authors | 2017 (font), packaged 2025 | none | none | SIL OFL 1.1 |
| `assets/manrope.woff2` | font | `@fontsource/manrope` 5.2.6, the variable file used for weights 600 to 800 (see `site/style.css`) | Manrope Project Authors | 2019 (font), packaged 2025 | none | none | SIL OFL 1.1 |
| `assets/manrope-regular.woff2` | font | `@fontsource/manrope` 5.2.6, the static weight-400 file (see `site/style.css`) | Manrope Project Authors | 2019 (font), packaged 2025 | none | none | SIL OFL 1.1 |
| `assets/mark.svg` | logo mark | original; geometric wolf-head line mark, hand-drawn SVG, no AI, no text | project author | carried from the source repository | none | hand-drawn | original work, MIT (LICENSE) |
| `assets/timber.glb.gz` | model | exported by `tools/export-wolf.mjs` from the rig and `art/sculpt.json.gz`; no prompt, no AI image | `tools/export-wolf.mjs` | 2026-12-24 | none | none | MIT with the code (LICENSE) |
| `assets/timber-lite.glb.gz` | model | exported by `tools/export-wolf.mjs --web --lite` from the rig and `art/sculpt.json.gz`; no prompt, no AI image | `tools/export-wolf.mjs` | 2026-12-24 | none | none | MIT with the code (LICENSE) |
| `art/sculpt.json.gz` | sculpt data | OLD's Blender 4.3 script `art/sculpt.py` over the rig's profiles; carried unchanged | Blender 4.3 (in OLD) | carried from the source repository | none | none | MIT with the code (LICENSE) |
| `art/sculpt.py` | script | OLD's Blender 4.3 sculpting script that produced `art/sculpt.json.gz`; carried unchanged, not run by any tool or test here | project author (in OLD) | carried from the source repository | none | none | MIT with the code (LICENSE) |
| `art/materials.md` | document | the generation prompts of the four image-model textures and the wolf face profile, copied from OLD's art notes | project author | carried from the source repository | text of the prompts | scrubbed of links to OLD | MIT with the code (LICENSE) |
| `assets/horizon.webp` | texture (aurora and mountains) | image-model generation (built-in ImageGen tool in OLD; vendor, model and date not recorded); converted to WebP with FFmpeg | image model, tool and version not recorded | carried from the source repository | `art/materials.md`, Aurora and mountains | converted to WebP (quality 96) | AI-generated, terms not recorded |
| `assets/lake.webp` | texture (ice and frost) | image-model generation (built-in ImageGen tool in OLD; vendor, model and date not recorded); converted to WebP with FFmpeg | image model, tool and version not recorded | carried from the source repository | `art/materials.md`, Ice and frost | converted to WebP (quality 92) | AI-generated, terms not recorded |
| `assets/fir.webp` | texture (black spruce cutout) | image-model generation (built-in ImageGen tool in OLD; vendor, model and date not recorded); converted to WebP with FFmpeg | image model, tool and version not recorded | carried from the source repository | `art/materials.md`, Black spruce | converted to WebP with alpha (quality 92) | AI-generated, terms not recorded |
| `assets/alloy.webp` | texture (graphite and titanium) | image-model generation (built-in ImageGen tool in OLD; vendor, model and date not recorded); converted to WebP with FFmpeg | image model, tool and version not recorded | carried from the source repository | `art/materials.md`, Graphite and titanium | converted to WebP (quality 92) | AI-generated, terms not recorded |
| `assets/machining.webp` | packed surface map | seeded script `scripts/surfaces.js` in OLD, not carried; red and green are surface slope, blue is wear | OLD script, seeded geometry and noise | carried from the source repository | none | none | original work, MIT (LICENSE) |
| `assets/inclusions.webp` | packed surface map | seeded script `scripts/surfaces.js` in OLD, not carried; red is fracture network, green air pockets, blue fine bubbles | OLD script, seeded geometry and noise | carried from the source repository | none | none | original work, MIT (LICENSE) |
| `assets/bark.webp` | texture | Poly Haven Fir Tree 01, 1K diffuse bark map | Rico Cilliers and Rob Tuytel (Poly Haven) | download date not recorded | none | converted from JPG to WebP (quality 80) | CC0 |
| `assets/needles.webp` | texture | Poly Haven Fir Tree 01, 1K twig diffuse map | Rico Cilliers and Rob Tuytel (Poly Haven) | download date not recorded | none | converted from JPG to WebP (quality 80) | CC0 |
| `assets/needleMask.webp` | texture | Poly Haven Fir Tree 01, 1K twig opacity map | Rico Cilliers and Rob Tuytel (Poly Haven) | download date not recorded | none | converted from JPG to WebP (quality 80) | CC0 |
| `assets/granite.webp` | texture | Poly Haven Rock Face 03, 1K diffuse map | Dario Barresi and Rico Cilliers (Poly Haven) | download date not recorded | none | converted from JPG to WebP (quality 80) | CC0 |
| `assets/graniteNormal.webp` | texture | Poly Haven Rock Face 03, 1K OpenGL normal map | Dario Barresi and Rico Cilliers (Poly Haven) | download date not recorded | none | converted from JPG to WebP (quality 80) | CC0 |
| `assets/mask.webp` | texture (wolf face profile) | image-model generation (built-in image generator in OLD; vendor, model and date not recorded); strict left-facing profile used by the coat shader; converted to WebP with FFmpeg | image model, tool and version not recorded | carried from the source repository | `art/materials.md`, Wolf face profile | converted to WebP (quality 94) | AI-generated, terms not recorded |

## To be added

These come from the source repository's art notes and are carried or reworked in later milestones (build plan section 1.4).
Image-model assets were made with the built-in ImageGen tool; the vendor, model and date were not recorded in the source
repository.

| file | kind | known provenance | prompt | licence |
| --- | --- | --- | --- | --- |
| timber-winter plate | hero plate | image model (built-in ImageGen tool) | recorded in the source repository | AI-generated, terms not recorded |
| timber-portrait plate | hero plate | image model (built-in ImageGen tool), edited from the winter plate | recorded in the source repository | AI-generated, terms not recorded |
| 02-machinery plate | hero plate | image model (built-in ImageGen tool) | prompt not recorded in the source repository | AI-generated, terms not recorded |
| 03-pack plate | hero plate | image model (built-in ImageGen tool) | prompt not recorded in the source repository | AI-generated, terms not recorded |
| awakening plate (only if a title plate is wanted) | hero plate | image model (built-in ImageGen tool) | prompt recorded in the source repository names its author; scrubbed | AI-generated, terms not recorded |

## Data sources

Real-place data carried into content and render modules. D-29 allows public landmarks only, each with a source; rows marked pending are owed by M5.

| where | what | source | status |
| --- | --- | --- | --- |
| `content/geography.js` | town coordinates with USGS GNIS feature ids | USGS Geographic Names Information System | retrieval date not recorded in the source repository; to be re-checked at M5 |
| `content/conover-layout.js` | the Conover frontage traced as generic lots (fuel, store, hardware, civic, station); no business names | a 2025 aerial of Vilas County, US 45 at County K | source and licence pending (M5, O-3); deliberate public-landmark layout |
| `render/winter-rescue.js` | the station sign text `STATION_SIGN` naming the town's fire department | the town's public fire department | public landmark; official link and fiction label due at M5 (O-3) |
| `content/timber-lines.js`, `content/sled-trails.js` | a real lakeside bar and a trail named after it in the source repository | none needed | replaced by the invented 'the Lakeside' and 'Walleye Run' at M0 (D-56) |
| `sim/region.js`, `sim/downtown.js` | downtown Wausau landmarks and the street grid as names only: the 400 Block, Dudley Tower, the Grand Theater (a listed historic theatre), the Riverwalk, Stewart Avenue, Washington, Jefferson and First to Fourth Streets, First Avenue, and their sign texts; one street renamed to the invented 'Mill Street' (D-61) | City of Wausau public street map and the National Register listing for the theatre | public landmarks, names only, no business; source links and review date pending (M5) |
| `sim/roads.js` | WIS 29, the 45×90 marker, County M and County U, the Mountain-Bay Trail, Marathon City, Weston and Hatley as road stops | Wisconsin DOT highway map; Marathon County park and trail pages | public landmarks, names only; source links and review date pending (M5) |
| `sim/waystations.js` | the North Line trail posts naming Merrill, Tomahawk and Minocqua; Rib Mountain base and crest (renamed from a ski-area business name at M1, D-62) | USGS GNIS for the towns; Rib Mountain State Park pages | public landmarks, names only; source links and review date pending (M5) |
| `sim/roads.js`, `sim/waystations.js` | two fire-number signs and a firewood-stand number | none: invented leading-zero numbers that cannot occur on a real sign (D-61) | invented |
