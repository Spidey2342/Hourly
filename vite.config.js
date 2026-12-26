import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
// Phones a few years old still get the right layout: the build keeps to CSS and JavaScript they understand.
const target = ["chrome92", "safari15.4", "firefox92"];
export default defineConfig({ plugins: [react()], build: { target, cssTarget: target, rollupOptions: { input: { index: "index.html", privacy: "privacy/index.html" } } } });
