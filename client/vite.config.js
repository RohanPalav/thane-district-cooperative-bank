import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

// In development the API is reached through the same origin as the site, as it is in production.
const proxy = {
  "/api": {
    target: process.env.API_PROXY_TARGET ?? "http://localhost:5015",
    changeOrigin: false,
  },
};

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy },
  preview: { proxy },
});
