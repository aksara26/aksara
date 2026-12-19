# Ctrl+S Existing File Save Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** In Electron, opening an existing file preserves its path so repeated `Ctrl+S` writes to that same file.

**Architecture:** Add a native multi-file open dialog to the existing Electron IPC bridge, returning only paths explicitly chosen by the user. Convert those paths to the existing serializable desktop file handles and use them when opening tabs; the current save path already writes directly through such handles. Keep the browser picker/input fallback and keep Save As separate.

**Tech Stack:** Electron IPC, vanilla JavaScript, existing Playwright E2E tests.

**Spec:** `docs/superpowers/specs/2026-12-19-ctrl-s-save-design.md`

## Global Constraints

- `Ctrl+S` overwrites the active file handle; it must not open Save As when that handle exists.
- New tabs still use Save As on first save, and Save As always asks for a destination.
- Desktop file access is authorized only for paths explicitly selected by the user.
- Browser Open behavior remains unchanged; a browser without writable file handles cannot overwrite its original input file.
- Session autosave remains separate from writing editor contents to disk.

## Review Focus

- **Repeated save:** an opened desktop file must use the same path for each `Ctrl+S`; assert the save picker is never called.
- **Multi-select:** every selected desktop file must open in its own tab with its own handle.
- **Canceled native picker:** canceling Open must leave tabs and editor state unchanged.
- **New unsaved tab:** first `Ctrl+S` must still ask for a save destination.
- **Unauthorized path:** a renderer-supplied path not selected by the user must still fail the existing desktop authorization check.

---

### Task 1: Add native Electron file-open bridge

**Files:**
- Modify: `desktop/main.js`
- Modify: `desktop/preload.cjs`
- Modify: `src/platform/desktop.js`
- Test: `tests/unit/platform-desktop.test.js`
- Test: desktop smoke coverage in `desktop/main.js`

**Interfaces:**
- Produces `pilihBerkasDesktop(): Promise<Array<{ __aksara: true, kind: "file", name: string, jalur: string }>>`; returns an empty array when the dialog is canceled.
- The main-process `desktop:pilih-buka` handler uses an `openFile` + `multiSelections` dialog, resolves each chosen path, adds only those exact files to `izin`, persists the allowlist, and returns `{ jalur, nama }` entries.

- [ ] **Step 1: Add a failing unit test** for `pilihBerkasDesktop()` asserting multiple paths become file descriptors and cancellation returns an empty list.
- [ ] **Step 2: Run the focused unit test** and verify it fails because the adapter method is not present.
- [ ] **Step 3: Implement `desktop:pilih-buka`** in `desktop/main.js`; do not grant directory-wide access.
- [ ] **Step 4: Expose `pilihBerkas`** through `desktop/preload.cjs` and map its results to `berkasDariJalur` in `src/platform/desktop.js`.
- [ ] **Step 5: Extend the desktop smoke check** to call `api.baca()` with an unselected path and assert rejection by the existing permission guard; run `npm run desktop -- --smoke`.
- [ ] **Step 6: Run the focused unit test** and verify the selected paths and cancellation behavior pass.

### Task 2: Open tabs with retained handles and verify repeated Ctrl+S

**Files:**
- Modify: `index.html`
- Modify: `src/main.js`
- Test: `tests/e2e/editor.spec.js`

**Interfaces:**
- Consumes: `pilihBerkasDesktop()` from Task 1.
- Produces `bukaDialogBerkas(): Promise<void>` in `src/main.js`: Electron uses native handles; browser continues using the existing file input.

- [ ] **Step 1: Add a failing Electron-bridge E2E test** that opens two returned files, edits one, presses `Ctrl+S` twice, and asserts both tabs have their own contents, both writes target the selected path, and `pilihSimpan` is never called.
- [ ] **Step 2: Run that E2E test** and verify it fails because Open currently discards the original file path.
- [ ] **Step 3: Route the Berkas > Buka button and `Ctrl+O` through `bukaDialogBerkas()`**; retain the existing `#open` input change handler for fallback and existing tests.
- [ ] **Step 4: Pass the selected handle to `bukaHandle()`** so the current `simpanTabAktif()` writes back to it without changing Save As behavior.
- [ ] **Step 5: Run the focused E2E test**, then verify a new untitled tab still invokes Save As and the browser file-input fallback still opens files.
- [ ] **Step 6: Run `npm test`, `npm run test:e2e -- --workers=1`, `npm run build`, and `git diff --check`.**
