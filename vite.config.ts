import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";
import { defineConfig, normalizePath } from "vite";

export default defineConfig({
  // Set so that every agent runtime can have its own cache directory
  cacheDir: process.env.AGENT_STATE_DIR
    ? path.join(process.env.AGENT_STATE_DIR, "vite-cache")
    : undefined,
  plugins: [tailwindcss(), reactRouter()],
  server: {
    watch: {
      // Anchored to this checkout: a broad `**/.claude/worktrees/**` would also
      // match every file of a worktree and stop its own live reload.
      ignored: [`${normalizePath(import.meta.dirname)}/.claude/worktrees/**`],
    },
  },
  // SSR has no index.html for Vite to crawl. Scan routes before the first
  // browser visit so newly discovered dependencies do not invalidate that page.
  optimizeDeps: { entries: ["app/root.tsx", "app/routes/**/*.{ts,tsx}"] },
});
