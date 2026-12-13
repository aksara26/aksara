import { defineConfig } from "vite";

// base relatif supaya hasil build bisa dimuat dari app:// di Electron.
export default defineConfig({
  base: "./",
});
