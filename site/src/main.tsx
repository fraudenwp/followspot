import "@fontsource-variable/archivo/standard.css";
import "followspot/styles.css";
import "./site.css";
import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { App } from "./app.tsx";

const root = document.getElementById("root")!;
const app = <StrictMode><App /></StrictMode>;
// The build writes the page into the HTML, the dev server does not.
if (root.firstElementChild) hydrateRoot(root, app);
else createRoot(root).render(app);
