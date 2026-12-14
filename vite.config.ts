import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { kgStoragePlugin } from "./vite-plugin-kg-storage";

export default defineConfig({
  plugins: [react(), kgStoragePlugin()],
});
