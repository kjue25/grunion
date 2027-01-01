import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Relative base so the built site works from any folder (GitHub Pages, Netlify, S3...).
export default defineConfig({
  base: "./",
  plugins: [react()],
  build: { rollupOptions: { input: ["index.html", "tides/index.html"] } },
});
