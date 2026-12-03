# Shillim Institute Archive — Codebase Map

> Last updated: 2026-11-29. Reflects the serverless admin editor
> (`admin-crud.html`), single-image category texture sheets
> (`data/textures.json`), WebP animation sprites, and the cleanup of the old
> admin/server system.

## Overview

This is an interactive archive website for the **Shillim Institute**, an organization in the Western Ghats (India) that sponsors art residencies, conservation fellowships, mapping workshops, and community programs. The website is built with **PixiJS v8** (WebGL-based 2D rendering) and uses a novel interaction model: users draw rectangular selections on a grid, the direction of their drag determines which project category is selected, and when enclosed regions form on the grid, matching projects appear in a sidebar panel. Animated creatures (ants, beetles, lizards, frogs, ladybugs, caterpillars) wander the canvas as the user paints. The site also has a standard searchable project index, individual per-artist project pages, and admin CRUD interfaces.

The site is fully static and deploys to **Netlify** from GitHub. Content is edited locally with `admin-crud.html`, which reads and writes the files in the repo folder directly (no server), then committed and pushed.

---

## Architecture Diagram

```
index.html (Landing Page / PixiJS App)
  |
  |-- shilim.css ............. Shared stylesheet for ALL HTML pages (fonts, layout, mobile overlay)
  |-- MobileCreatures.js ..... Standalone (non-module) creature spawner for the mobile redirect card
  |
  |-- Config.js ............. Global constants, PIXI app instance, grid config, project data loader
  |-- App.js ................. Initializes the PIXI renderer, attaches canvas to DOM
  |-- Resources.js ........... Landing screen; loads the 6 category texture sheets (data/textures.json), UI textures
  |     |                      Shows intro → loading bar → "CONTINUE" → inits sections + tutorial
  |     |
  |-- ImageSection.js ........ Core interactive grid — drag-to-paint mechanic
  |     |                      Determines category by drag direction (6 hexagonal directions)
  |     |                      Detects "surrounded" empty cell groups → triggers project reveals
  |     |-- Tutorial.js ....... Floating onboarding overlay (messages + GIF demos), gates early steps
  |     |-- LizardAnimator.js . Spawns ant/beetle/lizard sprites from enclosed groups
  |     |-- Transitions.js .... Shared GSAP slide-in/out cascade helpers (also used elsewhere)
  |     |-- Utils.js .......... getRandomSelectionRect()
  |
  |-- InfoSection.js ......... Left sidebar — "ARCHIVE INDEX" + scrollable project card list
  |     |-- ProjectCard.js .... Card factory + detail window
  |     |     |-- Transitions.js
  |     |     |-- LadybugAnimator.js . Ladybug that crawls a card on hover/open
  |     |-- ArchivePanel.js ... Full-screen in-app archive browser overlay
  |     |     |-- CaterpillarAnimator.js . Canvas-overlay caterpillar inside the panel
  |     |-- FrogAnimator.js ... Frog burst-crawl animation
  |
  |-- BottomLayout.js ........ Category proportion bar + text description box
  |
projectindex.html ............ Standalone searchable/filterable index page (uses shilim.css)
  |                            Fetches data/projects.json, renders cards with thumbnails
  |                            Filter by category (ART/COMMUNITY/ECOLOGY/RESEARCH/HEALTH/EDUCATION)
  |
assets/PROJECT-PAGES/<Name>/projectpage.html
  |                            One copy per project (from _template/); renders that folder's projectpage.json
  |
admin-crud.html .............. Content editor (Chrome/Edge, opened as a local file — no server)
  |                            Projects index + per-project pages, landing text, category texture sheets
  |
netlify.toml ................. Static deploy + cache headers
```

---

## File-by-File Breakdown

### Core JavaScript Modules (ES Modules)

| File | Purpose | Key Exports |
|---|---|---|
| **Config.js** | Central configuration. Creates the PIXI.Application. Defines grid params, 6 categories (ART, COMMUNITY, ECOLOGY, RESEARCH, HEALTH, EDUCATION), drag-direction enums, color palettes, folder paths for the 6 texture packs. Loads `data/projects.json` on init. | `app`, `TextureArray`, `GridCell`, `gridCells`, `projects`, `DragDirection`, `PLAIN_COLORS`, `interactiveRect`, `projectType`, `projectDescriptionTexts`, etc. |
| **App.js** | Initializes the PIXI renderer with antialiasing, appends the canvas to `#app-container`, handles window resize. | `initApp()` |
| **Resources.js** | Landing/intro sequence. Reads `data/textures.json` and loads the 6 category texture sheets (one WebP per category, started early by `index.html`), cutting each into a 62×50 grid of tile frames in `TextureArray[cat][row][col]`. Each sheet retries independently; on failure the button offers "TRY AGAIN". Also loads UI textures (background, RESET, HELP, PLUS, etc.). The archive button then inits the three sections and the Tutorial. | `LoadTextures()`, texture vars |
| **ImageSection.js** | The core interactive canvas. Users drag rectangles on the grid; drag angle (360° → 6 hexagonal sectors) selects which category texture is painted. `TextureStats` tracks per-direction fill percentages and flood-fills to detect "surrounded" empty groups; a new group adds a matching project card (via `window.addRandomProject(...)` with the 6 hexagonal percentages) and spawns a creature near the enclosure. Restart button, keyboard audio (keys 1/2/3), rounded-corner masking. | `initImageSection()` |
| **InfoSection.js** | Left sidebar (300px). "ARCHIVE INDEX" button opens the in-app `ArchivePanel`. Scrollable project-card container with GSAP momentum. `addRandomProject()` matches projects against current category percentages (primary + secondary). Hosts a FrogAnimator. | `initInfoSection()`, `archiveIndexValueLabelText` |
| **BottomLayout.js** | Bottom bar of 6 colored sections sized to each category's grid fill percentage, plus a text box showing project/category descriptions when groups are found. | `initBottomLayout()`, `updateSectionSizes()`, `updateTextBox()` |
| **ProjectCard.js** | Factory for PIXI project cards (title, author, date, expand button). Detail window with scrollable description + project-page link. Single-open-at-a-time. Uses Transitions and a hover ladybug. | `createProjectCard()` |
| **ArchivePanel.js** | Full-screen in-app archive overlay opened from the sidebar's "ARCHIVE INDEX". Builds a DOM panel + backdrop, renders projects, and runs a canvas caterpillar. An in-page alternative to navigating to `projectindex.html`. | `openArchivePanel()`, `closeArchivePanel()` |
| **Tutorial.js** | Floating onboarding overlay. Sequenced instructional messages each with an optional GIF (`assets/UI-ELEMENTS/tutorial/*.gif`). Gates early interaction until the user picks a category, paints, and encloses a region. | `startTutorial()`, `tutorialDragDone()`, `tutorialSurroundDone()`, `isTutorialBlocking()` |
| **Transitions.js** | Shared GSAP cascade motions for PixiJS containers (slide in/out from left/right, page-in) with common easing/duration constants. | `slideInFromRight/Left`, `slideOutToRight/Left`, `slidePageInFromRight`, `EASE_OUT`, `EASE_IN`, `DURATION` |
| **Utils.js** | `getRandomSelectionRect()` — random rectangle placement within bounds. | `getRandomSelectionRect()` |

### Creature Animators (ES Modules)

All frames are WebP (`<n>.webp`), converted from the original PNGs at the same size.

| File | Purpose | Key Exports |
|---|---|---|
| **LizardAnimator.js** | Loads ant / beetle / lizard frame sequences (`assets/ANIMATION-SPRITES/ant/`, `beetle/`, `lizard/`) and spawns one near a newly enclosed group. Uses masked (under) and unmasked (over) layers so creatures vanish at card edges. | `initLizardAnimator()`, `setSpawnPoint()`, `spawnLizard()` |
| **LadybugAnimator.js** | Loads idle / walk / idle-to-active ladybug frames (`assets/ANIMATION-SPRITES/ladybug/...`) and spawns a ladybug that crawls along a project card. | `initLadybugAnimator()`, `spawnLadybug()` |
| **FrogAnimator.js** | Burst-crawl frog animation (`assets/ANIMATION-SPRITES/Frog/Frogcycle_*.webp`) shown with the help dialog. | `initFrogAnimator()`, `spawnFrog()` |
| **BeeAnimator.js** | Canvas-overlay bee (`assets/ANIMATION-SPRITES/bee/`) used inside the ArchivePanel. | `initBeeAnimator()`, `spawnBee()` |
| **MobileCreatures.js** | Standalone, NON-module script (plain `<script defer>`). Spawns ant/beetle/lizard creatures on the `.mobile-redirect` card when tapped. Only downloads its frames on small screens. | (global `<script>`) |

### HTML Pages

| File | Purpose |
|---|---|
| **index.html** | Main entry point. Preloads the fonts and starts downloading the landing image and the 6 texture sheets in `<head>` (`window.__EARLY`), loads gsap/pixi + `shilim.css`, the standalone `MobileCreatures.js`, then runs `initApp()` → `LoadTextures()`. Includes a `.mobile-redirect` overlay steering small screens to the index. |
| **projectindex.html** | Standalone searchable archive index (no PixiJS). Fetches `data/projects.json`; card grid with thumbnails, category colour-coding, search, and filter chips. Uses `shilim.css`. Links to per-project pages. |
| **assets/PROJECT-PAGES/<Name>/projectpage.html** | Per-project page (a copy of `_template/projectpage.html`, inline styles). Renders `projectpage.json` from the same folder. Document sections are drawn page by page with PDF.js from `vendor/pdfjs/` (loaded only when a document scrolls near view); PDFs on other sites that block this fall back to the browser's own viewer, and Google Drive links use Drive's preview. |
| **admin-crud.html** | The content editor. Open it as a local file in Chrome or Edge and choose the repo folder once (File System Access API; the folder is remembered). Tabs: **Projects** (index entries, thumbnails with auto WebP, per-project page sections & media, landing text) and **Category Textures** (load an image per category → saved as a WebP sheet + `data/textures.json`). Not linked from the site; it can only edit a folder on the computer it is opened on. |

### Data Files

| File | Purpose |
|---|---|
| **data/projects.json** | Main project index. Array of project objects: title, author, startdate, enddate, date, primarycategory, secondarycategory, link, shortdescription, artistdescription, details, thumbnail (the fixed thumbnail shown everywhere), thumbnailalt (screen-reader alt text for the thumbnail; falls back to the title when blank). |
| **data/landing.json** | Landing/about copy; blank fields fall back to defaults in Resources.js. |
| **data/textures.json** | The texture sheet in use for each of the 6 categories (ordered as `folderPaths` in Config.js), plus the grid size (62 × 50). |
| **assets/PROJECT-PAGES/<Name>/projectpage.json** | Per-project page content: author, bio, and projects with ordered text/image/video/audio/document sections. Image sections hold `[{ filename, alt }]`; `alt` is the screen-reader description (blank falls back to "Project image N of M"). Video/audio hold `{ source, description }`; document (PDF) sections hold `{ source, title, description }` — `source` is a file in the project folder, a relative path, a URL or a Google Drive link; a blank `title` shows the file name. |

### Styling

| File | Purpose |
|---|---|
| **shilim.css** | Shared stylesheet for index.html, projectindex.html and admin-crud.html: self-hosted font faces, `.mobile-redirect` overlay, project-index styles, the in-app archive panel, help dialog and tutorial overlay. (Project pages carry their own inline CSS.) |

### Assets

| Folder/File | Purpose |
|---|---|
| **assets/GAME-TEXTURES/illustration1/ – illustration6/** | One `texture_<timestamp>.webp` sheet each (the one listed in `data/textures.json`). 1=ART, 2=COMMUNITY, 3=ECOLOGY, 4=RESEARCH, 5=HEALTH, 6=EDUCATION. Sheets are 1240×1000 (20 px tiles) or 2480×2000 (40 px). |
| **assets/GAME-TEXTURES/interactive_bg.png, index_bg.png, bg_white.png, white_circle_bg.png** | Grid background, archive-index label background, surrounded-region fill, circular button bg. |
| **assets/ANIMATION-SPRITES/ant/, beetle/, lizard/, ladybug/, Frog/, bee/** | WebP frame sequences for the creatures. |
| **assets/UI-ELEMENTS/** | RESET / HELP / PLUS / CLOSE icons, tutorial GIFs (pick-category, drag-paint, enclose), self-hosted fonts. |
| **assets/PREVIEW-ASSETS/thumbnail/** | Project thumbnails (`thumbnail_<timestamp>.*`) + `thumbs/*.webp` small copies the site loads first. |
| **assets/PREVIEW-ASSETS/previewimages/** | Landing-page images (`0.png`, `1.png` + `thumbs/`). The list of numbers is in index.html (`candidates`). |
| **assets/PROJECT-PAGES/<Name>/** | Per-project page + media. `_template/` is copied for new projects by the editor. |
| **assets/MEDIA-FILES/** | Audio/video clips: used by project pages and the keyboard shortcuts (1/2/3) in ImageSection. |

### Third-Party Libraries (vendored)

| File | Purpose |
|---|---|
| **pixi.min.js** | PixiJS v8.9.1 — WebGL 2D rendering engine. |
| **gsap.min.js** | GreenSock — animations/tweens. |
| **vendor/pdfjs/** | PDF.js 4.10.38 legacy build (Mozilla, Apache-2.0): `pdf.min.mjs` + worker, plus `cmaps/` and `standard_fonts/` fetched only by PDFs that need them. Used by project pages for Document sections. |
| *(CKEditor 5)* | Loaded from CDN by admin-crud.html only. |

### Tooling / Config

| File | Purpose |
|---|---|
| **netlify.toml** | Static publish of the repo root + cache headers (one-year caching for GAME-TEXTURES, ANIMATION-SPRITES, UI-ELEMENTS, PREVIEW-ASSETS, MEDIA-FILES, `vendor/` and `*.min.js`; `.mjs` served as JavaScript; project pages revalidate). |
| **.vscode/settings.json** | Live Server port, for previewing the site locally. |
| **.gitignore** | Ignores `node_modules/`, `.DS_Store`, and `*.min.js.map`. |

---

## How the Interactive Grid Works (Core Mechanic)

1. **Landing**: The Shillim Institute intro shows while the 6 category texture sheets (~0.5 MB WebP each) load in the background. Fonts pre-load so PixiJS text rasterises correctly. The archive button waits for any sheets still loading. The Tutorial overlay then guides first interactions.

2. **Grid Painting**: The right panel is a grid of 20px cells. Dragging creates a rectangular selection; the **angle of the drag** (360° split into 6 sectors of 60°) chooses which category's illustration tiles fill it.

3. **Surrounded Detection**: After each drag, `TextureStats.updateSurroundedEmptyCells()` flood-fills to find empty cell groups fully enclosed by filled cells. A newly enclosed group adds a matching project card to the sidebar and spawns a creature near it.

4. **Category Bar**: The bottom bar reflects the proportion of each category's cells.

5. **Project Discovery**: Projects are matched by comparing grid category percentages against each project's `primarycategory` / `secondarycategory`, preferring matches on both.

---

## Open Issues / Notes

### Still open
1. **`projectDescriptionTexts` in Config.js are placeholders** — still literally `'Description 1'`–`'Description 6'`. These show in the bottom text box for category descriptions and should be replaced with real copy.
2. **Desktop-first** — the PixiJS experience is fixed-size; small screens get the `.mobile-redirect` overlay to `projectindex.html` rather than a responsive grid.
3. **Audio uses `.mp4`/`.m4v`** for short clips — works but unconventional; `.mp3`/`.ogg` would be clearer.
4. **Per-project pages are copies** — each `assets/PROJECT-PAGES/<Name>/projectpage.html` is a copy of `_template/`; a fix to the template has to be copied to every folder.

### Cleanup performed (2026-11-29)
- Replaced the local Express server + Netlify function admin with the serverless `admin-crud.html`. Removed `admin.html`, `server.js`, `package.json`/`package-lock.json`/`node_modules`, `netlify/functions/`, `.claude/launch.json`, `scripts/generate-thumbnails.js` (WebP thumbnails are now built by the editor).
- Category textures: 6 × `textures.zip` (3,100 PNG tiles each, 24 MB total) → 6 WebP sheets (~2.7 MB total). Removed `jszip.min.js` and the `gridsplit/` tool (replaced by the editor's Category Textures tab).
- Animation sprites PNG → WebP (6.3 MB → 1.2 MB).
- Removed dead code/assets: `CaterpillarAnimator.js` + caterpillar sprites (loaded only by a broken script tag on one page), the fully transparent `LEAVES2/DRAGONFLY3/FROG1.png` decorations, unused `switch-category.gif`, an unused thumbnail, the per-project `thumbs/` folders (random thumbnails were replaced by fixed ones), the old root `projectpage.html` with `data/projectpage.json` / `data/sampleprojectpage.json` and their CSS, the unlinked test folders `PROJECT-PAGES/New2` and `testartist`, `HEXAGONAL_CATEGORIES_UPDATE.md`, and `.DS_Store` files.
