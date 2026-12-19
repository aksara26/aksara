# Local Preview Assets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make project-backed HTML and Markdown previews display relative local stylesheets and images without weakening the iframe sandbox.

**Architecture:** Resolve project-relative asset paths through the already-selected folder capability, then inline bytes as data URLs before assigning the generated document to `iframe.srcdoc`. The desktop bridge validates canonical paths under the chosen root; browser mode walks the selected `FileSystemDirectoryHandle`.

**Tech Stack:** JavaScript ES modules, DOMParser, Electron IPC, File System Access API, Vitest, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-19-preview-assets-design.md`

## Global Constraints

- Keep the preview iframe's empty `sandbox` attribute; previewed JavaScript must not run.
- Read assets only from the selected project root; reject traversal and symlink escapes.
- Preserve explicit `http(s):`, `data:`, and fragment references.
- Inline local linked CSS, images, and CSS `url(...)` resources as data URLs.
- Limit inline MIME types to CSS, PNG/JPEG/GIF/WebP/AVIF/SVG/ICO images, and WOFF/WOFF2/TTF/OTF fonts; do not read HTML or JavaScript as assets.
- With no project folder available, keep preview working and explain why relative assets cannot load.
- Do not add a package dependency or enable arbitrary filesystem/network access in the desktop bridge.

## Review Focus

- `../` and percent-encoded traversal must not cause reads outside the selected root; test path rejection in Task 1 and Task 2.
- A symlink inside the selected project that points outside it must not be read; test canonical containment in Task 1.
- Spaces, Unicode, query strings, and fragments in relative asset URLs must resolve without corrupting paths; test URL normalization in Task 2.
- Missing files and unsupported MIME types must surface as preview warnings rather than aborting the whole preview; test partial rendering in Task 2.
- External URLs and scripts must retain current behavior and sandbox restrictions; test preserved external references and blocked scripts in Task 2.

---

### Task 1: Read assets from the selected project safely

**Files:**
- Create: `src/files/project-assets.js`
- Create: `desktop/project-assets.js`
- Modify: `src/files/explorer.js`
- Modify: `src/platform/desktop.js`
- Modify: `desktop/preload.cjs`
- Modify: `desktop/main.js`
- Create: `tests/unit/project-assets.test.js`

**Interfaces:**
- `buatPenjelajah(...).bacaAset(jalurRelatif)` returns `Promise<{ mimeType: string, dataUrl: string }>` and reads only under the currently selected root.
- `window.aksaraDesktop.bacaAset(rootPath, jalurRelatif)` exposes the same result through IPC.
- Desktop path reading canonicalizes both root and asset with `realpath`, requires the selected root to be authorized, and rejects any target not contained by that root.

- [ ] **Step 1: Write failing tests** named `readsBrowserAssetWithinSelectedFolder`, `rejectsBrowserTraversal`, `readsDesktopAssetWithinAuthorizedRoot`, and `rejectsDesktopSymlinkEscape`; assert exact MIME/data URL output and that rejected paths are not read.
- [ ] **Step 2: Run** `npx vitest run tests/unit/project-assets.test.js`; confirm the asset-reader APIs are missing.
- [ ] **Step 3: Implement browser and desktop readers** in `src/files/project-assets.js` and `desktop/project-assets.js`; expose them through the explorer and the existing narrow preload/IPC bridge.
- [ ] **Step 4: Run** `npx vitest run tests/unit/project-assets.test.js tests/unit/terminal-server.test.js`; verify access stays inside the chosen project and existing IPC behavior is unchanged.
- [ ] **Step 5: Commit** the project-scoped asset readers and tests.

### Task 2: Inline assets into HTML and Markdown previews

**Files:**
- Create: `src/preview/assets.js`
- Modify: `src/preview/preview.js`
- Modify: `src/main.js`
- Modify: `desktop/main.js`
- Modify: `tests/e2e/level3.spec.js`
- Create: `tests/unit/preview-assets.test.js`

**Interfaces:**
- `sematkanAset({ html, jalurDokumen, bacaAset, onGalat })` returns HTML with local linked stylesheets, `<img>`/Markdown images, and CSS `url(...)` assets rewritten as data URLs.
- `bukaPratinjau` accepts the project-relative document path and an optional `bacaAset` callback; it still opens a sandboxed preview when no callback/root is available.

- [ ] **Step 1: Write failing unit tests** named `inlinesRelativeImageAndStylesheet`, `resolvesCssUrlFromStylesheetDirectory`, `preservesExternalAndDataUrls`, `rejectsEscapingAssetPath`, `keepsPreviewWhenOneAssetIsMissing`, and `warnsOnUnsupportedMime`; assert inlining, path bases, warnings, and preservation behavior.
- [ ] **Step 2: Run** `npx vitest run tests/unit/preview-assets.test.js`; confirm local assets are not resolved.
- [ ] **Step 3: Implement the asynchronous HTML/CSS resolver** in `src/preview/assets.js`; use the project reader from Task 1 and report per-asset failures without discarding the rest of the preview.
- [ ] **Step 4: Pass the active tab's project-relative path and reader through `src/main.js`**; keep files opened outside a project usable and show a clear message when their relative assets cannot be read.
- [ ] **Step 5: Add browser tests** `previewLoadsRelativeMarkdownImage`, `previewLoadsHtmlStylesheetAndImage`, and `previewWithoutProjectExplainsMissingAssets`; assert the stylesheet changes body color to `rgb(12, 34, 56)`, the local image has non-zero `naturalWidth`, and `sandbox=""` blocks a script side effect.
- [ ] **Step 6: Run** `npx vitest run tests/unit/preview-assets.test.js tests/unit/project-assets.test.js` and `npx playwright test tests/e2e/level3.spec.js --workers=1`; verify all preview asset cases.
- [ ] **Step 7: Extend Electron smoke** to read an image and stylesheet from a temporary authorized project through the packaged desktop bridge; assert both return the expected MIME type and data URL.
- [ ] **Step 8: Run** `npm test`, `npm run test:e2e -- --workers=1`, `npm run build`, and `timeout 180 npx electron . --no-sandbox --ozone-platform=headless --smoke`; verify all pass.
- [ ] **Step 9: Commit** the preview integration, browser tests, smoke coverage, and documentation.
