import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { kgStoragePlugin } from "./vite-plugin-kg-storage";

export default defineConfig({
  plugins: [react(), tailwindcss(), kgStoragePlugin()],
});
