// ProjectThumbs.js
// Resolves the thumbnail for a project. Each project shows the FIXED thumbnail
// set in the admin editor (the `thumbnail` field in data/projects.json).
//
// (Previously this picked a random image from the project's projectpage.json on
// every render, which meant fetching every project's page JSON at startup.)
//
// Usage:
//   import { pickThumb, thumbPath } from './ProjectThumbs.js';
//   const src = pickThumb(project);   // full-size configured thumbnail, or ''
//   const small = thumbPath(src);     // matching small WebP (may not exist)

// Map a full-resolution image path to its small WebP thumbnail, following the
// convention used by the admin editor (admin-crud.html):
//   <dir>/<name>.<ext>  ->  <dir>/thumbs/<name>.webp
// Callers should attempt this path first and fall back to the original if the
// thumbnail hasn't been generated yet.
export function thumbPath(src) {
    if (!src) return src;
    const m = String(src).match(/^(.*)\/([^/]+)\.[^./]+$/);
    if (!m) return src;
    return `${m[1]}/thumbs/${m[2]}.webp`;
}

// The project's configured thumbnail (full-size path), or '' if none is set.
export function pickThumb(project) {
    return (project && project.thumbnail) ? project.thumbnail : '';
}

// Kept for compatibility with older callers — the thumbnail is now fixed.
export async function getRandomThumb(project) {
    return pickThumb(project);
}

// No-op: nothing needs preloading now that thumbnails are fixed. Kept so
// existing imports keep working.
export async function preloadProjectImages() {}
