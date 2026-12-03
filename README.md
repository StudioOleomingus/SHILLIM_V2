# The Shillim Archive

Interactive archive website for the Shillim Institute (PixiJS, static site on Netlify).
See `CODEBASE_MAP.md` for how the code is organised.

## Editing content

1. Open `admin-crud.html` in **Chrome or Edge** (double-click it — no server or install needed).
2. The first time, click **Choose Folder…** and pick this repository folder, then allow editing.
   Later visits offer **Reconnect** with one click.
3. **Projects** tab: add / edit / delete archive entries, their thumbnails, each project's page
   (text, images, video, audio, documents) and the landing-page text. A **Document (PDF)** section
   shows the PDF inside the project page; visitors leaf through it, zoom, or go full screen.
   **Category Textures** tab: load an image for a category; it is fitted to the 62 × 50 grid and saved
   as the sheet the main page paints with.
4. Commit and push (e.g. GitHub Desktop). Netlify publishes the site automatically.

Use **Build Missing Thumbs** after adding images outside the editor (e.g. a new landing image in
`assets/PREVIEW-ASSETS/previewimages/` — also add its number to `candidates` in `index.html`).

## Previewing the site locally

The site uses JavaScript modules, so it must be served over http rather than opened as a file —
e.g. VS Code's Live Server extension (configured for port 5504), or `python3 -m http.server`.
