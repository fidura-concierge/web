import { fileURLToPath } from "node:url";

import { reactRouter } from "@react-router/dev/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss(), reactRouter()],
  resolve: {
    alias: { "~": fileURLToPath(new URL("./app", import.meta.url)) },
  },
  server: {
    host: true, // listen on all interfaces so the container port mapping works
    port: 5173,
    strictPort: true,
    // Dev only: other containers (e.g. Playwright) reach Vite as "frontend".
    allowedHosts: ["frontend", "localhost"],
    proxy: {
      // Same-origin API calls in dev; Caddy does the same job in production.
      "/api": process.env.API_PROXY_TARGET ?? "http://localhost:8080",
    },
  },
});
