import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@fontsource/bagel-fat-one/latin.css";
import "@fontsource-variable/figtree";
import "./base.css";
import "./lib/install.js"; // early, so the browser's install offer isn't missed
import Root from "./Root.jsx";

createRoot(document.getElementById("root")).render(<StrictMode><Root /></StrictMode>);
