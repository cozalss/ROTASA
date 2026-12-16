# Kampüsya Assessment Desk

A browser game in which the player is an external assessor running an informal TMMi v2.0 assessment of Kampüsya Teknoloji (a fictional university course-registration and cafeteria app) over one evening, then turning the findings into an improvement plan. It has seven steps, played as chapters in a 3D office: Plan, Collect evidence, Assess, Conclude, Report, Improve, Reflect. It is playable in English and Turkish.

The decision map and expert path are in [../docs/decision-map.md](../docs/decision-map.md).

## Play

Open the deployed link. Alternatively, run it locally. It is a static site with no build step, but ES modules need an HTTP server, so opening `index.html` from disk does not work.

```bash
cd simulation
python -m http.server 8080
# open http://localhost:8080
```

- **Language:** the first visit follows the browser language. Change it from the title menu (Türkçe / English) or Settings → Language. Official TMMi process-area and goal names stay in English.
- **No WebGL?** The game detects this and plays fully in the dossier. Add `?nothree` to the URL to test this path.
- **Frame rate:** the 3D office holds 60 fps on its own. It starts at a quality tier that suits the GPU and then measures every frame (with a GPU timer where the browser has one), stepping effects and render resolution down or up to stay inside the frame budget. On 120/144 Hz screens it draws an even 60–72 fps rather than heating a laptop GPU. The tiers are in `js/world/tiers.js`. Settings → Graphics *Low* caps the quality for very weak machines.
- **Progress** is saved in the browser (localStorage). Use *New game* on the title screen to start over.
- **Demo mode:** add `?demo` to the URL (for example `?demo&lang=tr`) and the game plays the expert path by itself in about four and a half minutes: an opening title sequence, a ghost cursor that shows each click, a caption strip with the route, stat cards for the key findings, full-screen infographics (the rating heatmap, the weakest-link rule, the budget), a cinematic camera, a day that passes during the site visit, synthesized sound and music, and an end card with the results. Space pauses, the Right arrow skips a step, M mutes the sound, and *Exit demo* returns to the normal game. The demo keeps its progress in memory only, so a real save is never touched. The pacing is in `js/demo/timing.js` and the stat cards in `js/demo/moments.js`.

## Deploy to Vercel

```bash
cd simulation
npx vercel login      # once, confirms in the browser
npx vercel --prod     # prints the public https://…vercel.app link
```

`vercel.json` turns the build off, serves the folder as it is, and sets security headers, including a CSP that allows only cdnjs and jsDelivr scripts. `.vercelignore` keeps tests, tools, docs and the demo pages out of the deployment. Alternatively, push the repository to GitHub and import it in the Vercel dashboard with **Root Directory = `simulation`**.

## Tests

```bash
cd simulation
npm test              # node:test, no dependencies
npm run coverage
```

- The data-integrity tests guard content accuracy:
  - every expert key evidence item exists and supports its goal;
  - the expert path fits the time and money budgets;
  - the action costs match Document I.
- The i18n tests check the translation runtime and that every Turkish template keeps its placeholders.

## Translations

The English text lives in the code. `js/i18n/i18n.js` translates each string at the point where it enters the page, by exact match or by `{0}` template. To refresh the Turkish dictionaries after a text change:

```bash
node tools/extract-strings.mjs > strings.json              # every player-facing string
# translate into <dir>/tr-<area>.json  { "strings": {en: tr}, "templates": [[en, tr]] }
node tools/build-i18n.mjs tr <dir> strings.json             # writes js/i18n/tr/*.js
```

## Structure

```
index.html            page shell: world layer, HUD slot, dossier stage, document viewer
css/                  tokens, layout, components, screens, world, game UI, shell, mentor, recap, director
js/main.js            boot: loads the language, starts the director
js/store.js           immutable state and saved progress
js/data/              case evidence (A–J, H1–H6, OBS), TMMi Level 2 goals with expert ratings, decisions and expert path
js/logic/             time budget, TAMAR rating rules, comparison, consequences, achievements, recap (pure, unit tested)
js/ui/                DOM helpers, shared components, dossier screen for each step
js/game/              director, chapters ch00–ch07, dialogue, HUD, title and pause menus, settings, mentor (Selin), glossary, trophies, recap
js/world/             Three.js office: people, props, lighting moods, post-processing, hotspots, adaptive quality
js/fx/                ambient backdrop, radar chart, 2D fallback, motion preferences
js/i18n/              translation runtime and Turkish dictionaries
tools/                string extraction and dictionary build scripts
tests/                node:test suites
```

## Learning material

The game is a branching simulation that teaches TMMi Level 2 (scope units K1, K2 and K3).

| Unit | Process areas | Where it is taught |
|---|---|---|
| K1 Policy and institutionalization | TPS, IH | Chapters 2–3 and 6; TMMi guide |
| K2 Planning and monitoring | TPL, TMC | Chapters 1–3 and 5; TMMi guide |
| K3 Design, execution and environment | TDE, TEV | Chapters 2–3 and 5; TMMi guide |

- **Lessons and objectives** are in `js/data/learning.js`.
- **Before and after check:** twelve questions, two per process area, offered before Chapter 1 and on the Reflect screen. The scoring is in `js/logic/learning.js`.

Course deliverables, in Turkish: [user guide](../docs/kullanim-kilavuzu.md), [design file](../docs/tasarim-dosyasi.md), [demo script](../docs/demo-video-metni.md), [declarations draft](../docs/beyanlar.md).

Turn on **Settings → Designer notes** to see the design reasoning on each dossier screen.

## Credits

- Team: Cem Özal, Sertaç Ataç.
- Three.js r128 (MIT).
- GSAP 3.12.5 (GreenSock standard license).
- Fonts: Big Shoulders Display, Public Sans and JetBrains Mono (SIL OFL).
- Sources:
  - TMMi Foundation, *TMMi Framework Release 2.0*;
  - *TAMAR Release 1.3*.
- The Kampüsya case was written by the team (see `../docs/case-bible.md`); the company and everyone in it are fictional.
