import { app, TextureArray, folderPaths, numberOfRows, numberOfColumns, cellSize, interactiveRect, stageHeight } from './Config.js';
import { initInfoSection } from './InfoSection.js';
import { initImageSection } from './ImageSection.js';
import { initBottomLayout } from './BottomLayout.js';
import { startTutorial } from './Tutorial.js';
import { slidePageInFromRight } from './Transitions.js';

let interactiveBgTexture;
let restartButtonTexture;
let whitebgTexture;
let indexBg;
let whiteCircleBg;
// ──────────────────────────────────────────────────────────────
// Category texture sheets
// Each category's illustration is ONE image (listed in data/textures.json,
// written by admin-crud.html > Category Textures). It is cut into a
// numberOfColumns x numberOfRows grid of tile frames here, all sharing the
// same GPU texture. (This replaced 6 zips of 3,100 tiny PNGs each.)
// ──────────────────────────────────────────────────────────────
// Images index.html started downloading early (see window.__EARLY there).
// Resolves to a PIXI texture, or null if the early copy isn't usable.
async function textureFromEarlyImage(img) {
    if (!img) return null;
    try {
        await img.decode();
        return PIXI.Texture.from(img);
    } catch (e) {
        return null;
    }
}

function earlyAssets() {
    return (typeof window !== 'undefined' && window.__EARLY) || {};
}

async function loadTextureManifest() {
    const early = await (earlyAssets().sheets || null);
    if (early && early.list.length === folderPaths.length) return early.list;
    try {
        const res = await fetch('data/textures.json', { cache: 'no-cache' });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        if (Array.isArray(data.textures) && data.textures.length === folderPaths.length) {
            return data.textures;
        }
        throw new Error('textures list is missing or has the wrong length');
    } catch (error) {
        console.error('Could not read data/textures.json:', error);
        throw error;
    }
}

function sliceSheetIntoTiles(texture, index) {
    const tileW = texture.width / numberOfColumns;
    const tileH = texture.height / numberOfRows;
    const source = texture.source;
    for (let row = 0; row < numberOfRows; row++) {
        for (let col = 0; col < numberOfColumns; col++) {
            const frame = new PIXI.Rectangle(col * tileW, row * tileH, tileW, tileH);
            TextureArray[index][row][col] = { texture: new PIXI.Texture({ source, frame }) };
        }
    }
}

async function LoadTextures() {
    try {
        let isLoading = false;
        let texturesLoaded = false;

        // ──────────────────────────────────────────────────────────────
        // Copy / content
        // ──────────────────────────────────────────────────────────────
        // Defaults; overridden by data/landing.json (editable in admin-crud.html).
        const LANDING_DEFAULTS = {
            title: 'THE SHILLIM ARCHIVE',
            description:
                'This website is an interactive repository of projects by the Shillim Institute and other associated organisations. It encompasses work ranging from art residencies and mapping workshops to ecological surveys and reforestation programs, as well as educational and craft initiatives, and other such community outreach.\n\nThe archive invites visitors to draw new associations between these varied works, situating each project within the landscape of the Sahyadris from which they emerge',
            aboutHeading: 'The Shillim Institute.',
            aboutSubtitle: 'Inspiring Commitment to Action through Sustainable art practices\nin the Sahyadri Western Ghats India.',
            aboutBody:
                'Located in the Western Ghats, The Shillim Institute safeguards approximately 2000 acres of land in the Northern region of this mountain range, which has been declared a UNESCO World Heritage Site and a biodiversity conservation hotspot. The Institute has enlisted local communities as forest guards and introduced thousands of native plant species, resulting in the flourishing of over a million trees comprising 64 diverse species.\n\nThe Pavna Collective is a consortium of conservation, ecology, and art organizations, convened by the Shillim Institute. Among its initiatives, the Pavna Collective sponsors 3-6 art residencies a year, fellowships, Mapping Workshop, Cultural documentation and Skill development programs in the Sayadri ranges.',
            aboutButton: 'ABOUT',
            archiveButton: 'GO TO THE ARCHIVE',
            returnButton: 'Return'
        };
        let landing = { ...LANDING_DEFAULTS };
        try {
            const r = await fetch('data/landing.json', { cache: 'no-cache' });
            if (r.ok) {
                const data = await r.json();
                for (const k of Object.keys(LANDING_DEFAULTS)) {
                    if (typeof data[k] === 'string' && data[k].trim()) landing[k] = data[k];
                }
            }
        } catch (e) { /* keep defaults */ }
        const ARCHIVE_DESC = landing.description;
        const ABOUT_HEADING = landing.aboutHeading;
        const ABOUT_SUBTITLE = landing.aboutSubtitle;
        const ABOUT_BODY = landing.aboutBody;

        // ──────────────────────────────────────────────────────────────
        // Geometry
        // ──────────────────────────────────────────────────────────────
        const GREEN = 0x86bf9b;
        const INK = 0x1f1f1f;
        const BOX_FILL = 0xe8e8e8;
        const BTN_DARK = 0xcfcfcf;
        const BTN_LIGHT = 0xe2e2e2;
        const WHITE_CARD = 0xffffff;

        const PLAY_GAP = 14;
        const cardX = interactiveRect.x + PLAY_GAP;
        const cardY = PLAY_GAP;
        const cardW = interactiveRect.width - PLAY_GAP * 2;
        const cardH = stageHeight - PLAY_GAP * 2;
        const cardCX = cardX + cardW / 2;
        const cardCY = cardY + cardH / 2;

        const BOX_W = 920;
        const BOX_X = Math.round(cardCX - BOX_W / 2);
        const PAD = 40;
        const WRAP = BOX_W - PAD * 2;

        const BTN_H = 58;
        const BTN_GAP = 18;          // gap between box and button row
        const BTN_RADIUS = 14;
        const BTN_PAD_X = 30;

        // ──────────────────────────────────────────────────────────────
        // Containers
        // ──────────────────────────────────────────────────────────────
        const intro = new PIXI.Container();
        app.stage.addChild(intro);

        // Big white card
        const whiteBox = new PIXI.Graphics();
        whiteBox.beginFill(WHITE_CARD);
        whiteBox.drawRoundedRect(cardX, cardY, cardW, cardH, 28);
        whiteBox.endFill();
        whiteBox.eventMode = 'static';
        whiteBox.hitArea = new PIXI.Rectangle(cardX, cardY, cardW, cardH);
        intro.addChild(whiteBox);

        // The grey description box (redrawn per view). It captures its own
        // clicks so that tapping inside the box never triggers the
        // click-outside-to-return behaviour.
        const box = new PIXI.Graphics();
        box.eventMode = 'static';
        box.on('pointertap', (e) => { if (e && e.stopPropagation) e.stopPropagation(); });
        intro.addChild(box);

        // ---- Archive (default) content ----
        const archiveContent = new PIXI.Container();
        intro.addChild(archiveContent);

        const descText = new PIXI.Text(ARCHIVE_DESC, {
            fontFamily: 'Hind Madurai', fontWeight: '63', fontSize: 21, fill: INK,
            align: 'justify', wordWrap: true, wordWrapWidth: WRAP, lineHeight: 30
        });
        archiveContent.addChild(descText);

        const bigTitle = new PIXI.Text(landing.title, {
            fontFamily: 'Hind Madurai', fontWeight: '630', fontSize: 82, fill: GREEN, letterSpacing: 1
        });
        if (bigTitle.width > WRAP) bigTitle.scale.set(WRAP / bigTitle.width);
        archiveContent.addChild(bigTitle);

        // ---- About content ----
        const aboutContent = new PIXI.Container();
        aboutContent.visible = false;
        intro.addChild(aboutContent);

        const aboutHeading = new PIXI.Text(ABOUT_HEADING, {
            fontFamily: 'Gelasio', fontWeight: '700', fontSize: 42,  fill: GREEN
        });
        aboutContent.addChild(aboutHeading);

        const aboutSubtitle = new PIXI.Text(ABOUT_SUBTITLE, {
            fontFamily: 'Hind Madurai', fontWeight: '100', fontSize: 21, fill: 0x1a1a1a,
            lineHeight: 28, wordWrap: true, wordWrapWidth: WRAP
        });
        aboutContent.addChild(aboutSubtitle);

        const aboutBody = new PIXI.Text(ABOUT_BODY, {
            fontFamily: 'Hind Madurai', fontSize: 20, fill: 0x1f1f1f,
            align: 'justify', wordWrap: true, wordWrapWidth: WRAP, lineHeight: 27
        });
        aboutContent.addChild(aboutBody);

        // ──────────────────────────────────────────────────────────────
        // Buttons
        // ──────────────────────────────────────────────────────────────
        // Generic pill button factory. Returns { container, setWidth, label, bg }.
        function makeButton({ text, fill, align = 'left', icon = null }) {
            const c = new PIXI.Container();
            c.eventMode = 'static';
            c.cursor = 'pointer';

            const bg = new PIXI.Graphics();
            c.addChild(bg);

            const label = new PIXI.Text(text, {
                fontFamily: 'Hind Madurai', fontWeight: '200', fontSize: 19, fill: 0x222222, letterSpacing: 1
            });
            label.anchor.set(0, 0.5);
            label.y = BTN_H / 2;
            c.addChild(label);

            let iconGfx = null;
            if (icon) {
                iconGfx = new PIXI.Graphics();
                c.addChild(iconGfx);
            }

            let curW = 0;
            function draw(w) {
                curW = w;
                bg.clear();
                bg.beginFill(fill);
                bg.drawRoundedRect(0, 0, w, BTN_H, BTN_RADIUS);
                bg.endFill();
                c.hitArea = new PIXI.Rectangle(0, 0, w, BTN_H);

                if (icon === 'arrow') {
                    // right-aligned text + triangle
                    const aSize = 12;
                    const aX = w - BTN_PAD_X - aSize;
                    const aCY = BTN_H / 2;
                    iconGfx.clear();
                    iconGfx.beginFill(0x222222);
                    iconGfx.moveTo(aX, aCY - aSize / 2);
                    iconGfx.lineTo(aX + aSize, aCY);
                    iconGfx.lineTo(aX, aCY + aSize / 2);
                    iconGfx.closePath();
                    iconGfx.endFill();
                    label.anchor.set(1, 0.5);
                    label.x = aX - 16;
                } else if (icon === 'back') {
                    // left-pointing triangle then text
                    const aSize = 12;
                    const aX = BTN_PAD_X;
                    const aCY = BTN_H / 2;
                    iconGfx.clear();
                    iconGfx.beginFill(0x222222);
                    iconGfx.moveTo(aX + aSize, aCY - aSize / 2);
                    iconGfx.lineTo(aX, aCY);
                    iconGfx.lineTo(aX + aSize, aCY + aSize / 2);
                    iconGfx.closePath();
                    iconGfx.endFill();
                    label.anchor.set(0, 0.5);
                    label.x = aX + aSize + 16;
                } else {
                    label.anchor.set(align === 'right' ? 1 : 0, 0.5);
                    label.x = align === 'right' ? w - BTN_PAD_X : BTN_PAD_X;
                }
            }

            // intrinsic width for auto-sized buttons (icon adds room)
            function intrinsicWidth() {
                let w = label.width + BTN_PAD_X * 2;
                if (icon === 'back') w = label.width + BTN_PAD_X * 2 + 12 + 16;
                return Math.ceil(w);
            }

            c.on('pointerover', () => { bg.tint = 0xf0f0f0; });
            c.on('pointerout', () => { bg.tint = 0xffffff; });

            return { container: c, draw, intrinsicWidth, label, bg };
        }

        const aboutBtn = makeButton({ text: landing.aboutButton, fill: BTN_DARK, align: 'left' });
        const goBtn = makeButton({ text: landing.archiveButton, fill: BTN_LIGHT, icon: 'arrow' });
        const closeBtn = makeButton({ text: landing.returnButton, fill: BTN_DARK, icon: 'back' });

        intro.addChild(aboutBtn.container);
        intro.addChild(goBtn.container);
        intro.addChild(closeBtn.container);

        // ──────────────────────────────────────────────────────────────
        // Layout
        // ──────────────────────────────────────────────────────────────
        let view = 'archive'; // 'archive' | 'about'

        function layout() {
            const isAbout = view === 'about';
            archiveContent.visible = !isAbout;
            aboutContent.visible = isAbout;
            aboutBtn.container.visible = !isAbout;
            goBtn.container.visible = !isAbout;
            closeBtn.container.visible = isAbout;

            // Measure inner content height for the current view
            let innerH;
            if (isAbout) {
                innerH = aboutHeading.height + 18 + aboutSubtitle.height + 22 + aboutBody.height;
            } else {
                innerH = descText.height + 30 + bigTitle.height;
            }
            const boxH = innerH + PAD * 2;

            // Anchor the box BOTTOM (and therefore the button row) at a fixed
            // position derived from the default archive view, so toggling to the
            // taller about view grows the box upward instead of shifting the
            // button / box-bottom. This keeps the ABOUT/close button and the
            // bottom edge of the text box in place across views.
            const archiveInnerH = descText.height + 30 + bigTitle.height;
            const archiveBoxH = archiveInnerH + PAD * 2;
            const archiveGroupH = archiveBoxH + BTN_GAP + BTN_H;
            const ANCHOR_BOTTOM = Math.round(cardCY - archiveGroupH / 2) + archiveBoxH;

            const boxY = ANCHOR_BOTTOM - boxH;

            // Draw box
            box.clear();
            box.beginFill(BOX_FILL);
            box.drawRoundedRect(BOX_X, boxY, BOX_W, boxH, 22);
            box.endFill();
            box.hitArea = new PIXI.Rectangle(BOX_X, boxY, BOX_W, boxH);

            // Place content
            const left = BOX_X + PAD;
            if (isAbout) {
                let cy = boxY + PAD;
                aboutHeading.x = left; aboutHeading.y = cy; cy += aboutHeading.height + 18;
                aboutSubtitle.x = left; aboutSubtitle.y = cy; cy += aboutSubtitle.height + 22;
                aboutBody.x = left; aboutBody.y = cy;
            } else {
                descText.x = left; descText.y = boxY + PAD;
                bigTitle.x = left; bigTitle.y = boxY + PAD + descText.height + 30;
            }

            // Button row sits below the box, spanning the box width
            const rowY = boxY + boxH + BTN_GAP;

            if (isAbout) {
                const w = closeBtn.intrinsicWidth();
                closeBtn.draw(w);
                closeBtn.container.x = BOX_X;
                closeBtn.container.y = rowY;
            } else {
                const aboutW = aboutBtn.intrinsicWidth();
                aboutBtn.draw(aboutW);
                aboutBtn.container.x = BOX_X;
                aboutBtn.container.y = rowY;

                const goX = BOX_X + aboutW + 12;
                const goW = (BOX_X + BOX_W) - goX;
                goBtn.draw(goW);
                goBtn.container.x = goX;
                goBtn.container.y = rowY;
            }
        }

        // ──────────────────────────────────────────────────────────────
        // Interactions
        // ──────────────────────────────────────────────────────────────
        aboutBtn.container.on('pointertap', (e) => {
            if (e && e.stopPropagation) e.stopPropagation();
            view = 'about';
            layout();
        });

        closeBtn.container.on('pointertap', (e) => {
            if (e && e.stopPropagation) e.stopPropagation();
            view = 'archive';
            layout();
        });

        // Click anywhere outside the box (on the white card) returns from the
        // about view. Taps on the box / buttons stop propagation, so only
        // outside clicks reach here.
        whiteBox.on('pointertap', () => {
            if (view === 'about') {
                view = 'archive';
                layout();
            }
        });

        layout();

        // ──────────────────────────────────────────────────────────────
        // Random preview image (left gap between container and white card)
        // ──────────────────────────────────────────────────────────────
        (async function loadPreviewImage() {
            let tex = null;

            // Prefer the small WebP the page already started streaming via the
            // <head> preload hint — it's likely in cache already, so this
            // resolves almost instantly and avoids extra downloads.
            const preferred = (typeof window !== 'undefined') ? window.__PREVIEW_SRC : null;
            tex = await textureFromEarlyImage(earlyAssets().preview);
            if (!tex && preferred) {
                tex = await PIXI.Assets.load(preferred).catch(() => null);
            }

            // If the thumbnail is missing, fall back to the full-size original.
            const preferredFull = (typeof window !== 'undefined') ? window.__PREVIEW_SRC_FULL : null;
            if (!tex && preferredFull) {
                tex = await PIXI.Assets.load(preferredFull).catch(() => null);
            }

            // Last resort: probe the known indices. (Previously this always
            // downloaded every available preview and then used just one.)
            if (!tex) {
                const candidates = (typeof window !== 'undefined' && window.__PREVIEW_CANDIDATES) || [0, 1];
                const attempts = candidates.map((i) =>
                    PIXI.Assets.load(`assets/PREVIEW-ASSETS/previewimages/${i}.png`).catch(() => null)
                );
                const results = await Promise.all(attempts);
                const previewTextures = results.filter(Boolean);
                if (previewTextures.length === 0) return;
                tex = previewTextures[Math.floor(Math.random() * previewTextures.length)];
            }

            const previewSprite = new PIXI.Sprite(tex);

            // Scale to fit the left gap width, maintain aspect ratio
            const gapWidth = cardX - 20;
            const nativeW = tex.width;
            const nativeH = tex.height;
            const scale = Math.min(gapWidth / nativeW, stageHeight / nativeH);
            previewSprite.scale.set(scale);

            previewSprite.anchor.set(1, 0.5);
            previewSprite.x = cardX;
            previewSprite.y = stageHeight / 2;
            previewSprite.eventMode = 'static';
            previewSprite.cursor = 'pointer';
            // Bottom of the intro stack so the lizard can sit above the image
            // but still below the white card.
            intro.addChildAt(previewSprite, 0);

            // ──────────────────────────────────────────────────────────────
            // Block-by-block reveal (variable-sized rectangles)
            // A purely cosmetic overlay: the real sprite starts invisible while
            // a patchwork of rectangles — each a sub-texture of the same image —
            // fades in over a randomised wave. The patchwork comes from
            // recursively splitting the image at random points, so pieces vary
            // between MIN_BLOCK and MAX_BLOCK on each side. When it finishes we
            // show the real sprite and discard the overlay, so all the existing
            // interaction (hover-to-spawn lizard, z-ordering) is unaffected.
            (function revealInBlocks() {
                const MIN_BLOCK = 60;   // display px — 3x the old 20px squares
                const MAX_BLOCK = 180;

                const dispW = nativeW * scale;
                const dispH = nativeH * scale;
                const left = cardX - dispW;
                const top = stageHeight / 2 - dispH / 2;

                // No GSAP (or a degenerate size) → just show it immediately.
                if (typeof gsap === 'undefined' || dispW <= 0 || dispH <= 0) {
                    previewSprite.alpha = 1;
                    return;
                }

                const source = tex.source;
                const fx = (tex.frame && tex.frame.x) || 0;
                const fy = (tex.frame && tex.frame.y) || 0;

                // Guillotine split into random rectangles.
                const rects = [];
                (function split(x, y, w, h) {
                    const canSplitW = w >= MIN_BLOCK * 2;
                    const canSplitH = h >= MIN_BLOCK * 2;
                    const fits = w <= MAX_BLOCK && h <= MAX_BLOCK;
                    if ((!canSplitW && !canSplitH) || (fits && Math.random() < 0.35)) {
                        rects.push({ x, y, w, h });
                        return;
                    }
                    // Prefer cutting across the longer side.
                    const cutW = canSplitW && (!canSplitH || w > h || (w === h && Math.random() < 0.5));
                    const span = cutW ? w : h;
                    const at = Math.round(MIN_BLOCK + Math.random() * (span - MIN_BLOCK * 2));
                    if (cutW) {
                        split(x, y, at, h);
                        split(x + at, y, w - at, h);
                    } else {
                        split(x, y, w, at);
                        split(x, y + at, w, h - at);
                    }
                })(0, 0, dispW, dispH);

                const revealContainer = new PIXI.Container();
                revealContainer.x = left;
                revealContainer.y = top;
                // Sit directly above the (now hidden) preview sprite, still
                // below the white card.
                intro.addChildAt(revealContainer, intro.getChildIndex(previewSprite) + 1);

                previewSprite.alpha = 0;

                const blocks = rects.map(({ x, y, w, h }) => {
                    // Matching slice of the source image for this piece.
                    const frame = new PIXI.Rectangle(fx + x / scale, fy + y / scale, w / scale, h / scale);
                    const blockSprite = new PIXI.Sprite(new PIXI.Texture({ source, frame }));
                    blockSprite.x = x;
                    blockSprite.y = y;
                    blockSprite.width = w;
                    blockSprite.height = h;
                    blockSprite.alpha = 0;
                    revealContainer.addChild(blockSprite);
                    return blockSprite;
                });

                gsap.to(blocks, {
                    alpha: 1,
                    duration: 0.45,
                    ease: 'power2.out',
                    stagger: { amount: 1.4, from: 'random' },
                    onComplete: () => {
                        previewSprite.alpha = 1;
                        revealContainer.destroy({ children: true });
                    }
                });
            })();

            // Load lizard frames for click-to-spawn
            // (all frames requested in parallel; keep the run up to any gap)
            const frameResults = await Promise.all(Array.from({ length: 11 }, (_, f) =>
                PIXI.Assets.load(`assets/ANIMATION-SPRITES/lizard/${f}.webp`).catch(() => null)));
            const firstGap = frameResults.indexOf(null);
            const lizardFrames = firstGap < 0 ? frameResults : frameResults.slice(0, firstGap);
            if (firstGap >= 0) console.warn(`Preview lizard: frame ${firstGap} missing`);

            // Only one lizard runs at a time; hover does nothing while active.
            let lizardActive = false;

            previewSprite.on('pointerover', (e) => {
                if (e && e.stopPropagation) e.stopPropagation();
                if (lizardFrames.length === 0) return;
                if (lizardActive) return;
                lizardActive = true;

                const sprite = new PIXI.AnimatedSprite(lizardFrames);
                sprite.anchor.set(0.5);
                sprite.animationSpeed = 0.16;
                sprite.scale.set(0.8);
                sprite.play();

                // Insert directly above the decorative image, but below the
                // white card (which now sits above the image).
                const previewIdx = intro.getChildIndex(previewSprite);
                intro.addChildAt(sprite, previewIdx + 1);

                // Gentle path through the gap. The lizard enters above the top
                // edge and exits below the bottom edge, swaying to one side in a
                // single soft arc (no sharp turns). Once it completes a pass it
                // reverses and travels back, alternating direction indefinitely.
                const gapW = cardX;
                const xCenter = gapW * (0.4 + Math.random() * 0.2);       // horizontal centre (fixed for the run)
                let amplitude = gapW * (0.18 + Math.random() * 0.12);     // gentle sideways sway
                let curveDir = Math.random() < 0.5 ? 1 : -1;              // bulge left or right
                let yStart = -250;                                        // above the top edge
                let yEnd = stageHeight + 250;                             // below the bottom edge

                sprite.x = xCenter;
                sprite.y = yStart;

                let t = 0;
                const PATH_SPEED = 0.001;
                let lastX = sprite.x, lastY = sprite.y;
                let paused = false;

                const onTick = () => {
                    if (paused) return;

                    t += PATH_SPEED;

                    if (t >= 1) {
                        // Reverse direction and start a fresh arc back the other way.
                        t = 0;
                        const tmp = yStart; yStart = yEnd; yEnd = tmp;
                        amplitude = gapW * (0.18 + Math.random() * 0.12);
                        curveDir = Math.random() < 0.5 ? 1 : -1;
                        lastX = sprite.x;
                        lastY = sprite.y;

                        // Rest 3–6s off-screen before heading back.
                        paused = true;
                        setTimeout(() => { paused = false; }, 12000 + Math.random() * 8000);
                        return;
                    }

                    // Single half-sine bulge for a soft curve; linear traverse.
                    const nx = xCenter + Math.sin(t * Math.PI) * amplitude * curveDir;
                    const ny = yStart + (yEnd - yStart) * t;

                    const angle = Math.atan2(ny - lastY, nx - lastX);
                    sprite.rotation = angle + Math.PI / 2;

                    sprite.x = nx;
                    sprite.y = ny;
                    lastX = nx;
                    lastY = ny;
                };

                app.ticker.add(onTick);
            });
        })();

        // ──────────────────────────────────────────────────────────────
        // Texture loading (background)
        // ──────────────────────────────────────────────────────────────
        // Each category sheet is tracked separately, so a retry only re-loads
        // the ones that failed (and never duplicates one still in flight).
        const sheetPromises = folderPaths.map(() => null);
        let bgTexturesLoaded = false;
        let manifestPromise = null;

        const maxRetries = 3;
        const retryDelay = 1000;

        async function loadTextureWithRetry(path, retries = 0) {
            try {
                return await PIXI.Assets.load(path);
            } catch (error) {
                if (retries < maxRetries) {
                    const delay = retryDelay * Math.pow(2, retries); // 1s, 2s, 4s
                    console.log(`Retry ${retries + 1} for ${path} in ${delay / 1000}s`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    return loadTextureWithRetry(path, retries + 1);
                }
                throw new Error(`Failed to load texture ${path} after ${maxRetries} retries`);
            }
        }

        function getManifest() {
            if (!manifestPromise) {
                manifestPromise = loadTextureManifest().catch((error) => {
                    manifestPromise = null; // allow a later retry
                    throw error;
                });
            }
            return manifestPromise;
        }

        async function loadSheetTexture(index, url) {
            // Use the copy index.html already started downloading, if it matches.
            const early = await (earlyAssets().sheets || null);
            if (early && early.list[index] === url) {
                const tex = await textureFromEarlyImage(early.images[index]);
                if (tex) return tex;
            }
            return loadTextureWithRetry(url);
        }

        function loadSheet(index, url) {
            if (!sheetPromises[index]) {
                sheetPromises[index] = loadSheetTexture(index, url)
                    .then((texture) => sliceSheetIntoTiles(texture, index))
                    .catch((error) => {
                        sheetPromises[index] = null; // allow a later retry
                        throw error;
                    });
            }
            return sheetPromises[index];
        }

        async function loadAllTextures() {
            // The six category sheets load in parallel, each with its own retries.
            const urls = await getManifest();
            await Promise.all(urls.map((url, index) => loadSheet(index, url)));

            if (!bgTexturesLoaded) {
                [interactiveBgTexture, restartButtonTexture, whitebgTexture, indexBg, whiteCircleBg] = await Promise.all([
                    loadTextureWithRetry('assets/GAME-TEXTURES/interactive_bg.png'),
                    loadTextureWithRetry('assets/UI-ELEMENTS/RESET.png'),
                    loadTextureWithRetry('assets/GAME-TEXTURES/bg_white.png'),
                    loadTextureWithRetry('assets/GAME-TEXTURES/index_bg.png'),
                    loadTextureWithRetry('assets/GAME-TEXTURES/white_circle_bg.png'),
                ]);

                // Warm the Assets cache for sprites used later in InfoSection
                // (loaded there via PIXI.Sprite.from). Not captured into the
                // exported texture variables — just preloaded so they're ready.
                await Promise.all([
                    loadTextureWithRetry('assets/UI-ELEMENTS/PLUS.png'),
                    loadTextureWithRetry('assets/UI-ELEMENTS/HELP.png'),
                ]);
                bgTexturesLoaded = true;
            }

            texturesLoaded = true;
        }

        // A failed load clears itself, so the next click starts a fresh
        // attempt rather than re-awaiting the same rejected promise.
        let textureLoadingPromise = null;
        function startTextureLoading() {
            if (!textureLoadingPromise) {
                textureLoadingPromise = loadAllTextures().catch((error) => {
                    textureLoadingPromise = null;
                    throw error;
                });
            }
            return textureLoadingPromise;
        }

        // Start in the background while the visitor reads the landing text
        // (not on small screens, which only see the mobile card). If this
        // fails, clicking the button simply tries again.
        if (!window.matchMedia('(max-width: 1024px)').matches) {
            startTextureLoading().catch((error) => {
                console.error('Background texture loading failed (will retry on click):', error);
            });
        }

        // ──────────────────────────────────────────────────────────────
        // Launch the archive
        // ──────────────────────────────────────────────────────────────
        goBtn.container.on('pointertap', async (e) => {
            if (e && e.stopPropagation) e.stopPropagation();
            if (isLoading) return;

            if (!texturesLoaded) {
                isLoading = true;
                goBtn.label.text = 'LOADING…';
                try {
                    await startTextureLoading();
                } catch (error) {
                    console.error('Error loading textures:', error);
                    goBtn.label.text = 'TRY AGAIN';
                    isLoading = false;
                    return;
                }
            }
            isLoading = false;

            intro.visible = false;

            app.stage.x = app.screen.width;

            await initInfoSection();
            await initImageSection();
            await initBottomLayout();

            slidePageInFromRight(app.stage, app.screen.width, {
                duration: 0.75,
                onComplete: () => startTutorial()
            });
        });

        return {
            success: true,
            message: 'Ready to start'
        };

    } catch (error) {
        console.error('Error in LoadTextures:', error);
        throw error;
    }
}

export { LoadTextures, interactiveBgTexture, restartButtonTexture, whitebgTexture, indexBg, whiteCircleBg };
