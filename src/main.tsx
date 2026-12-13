import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./design/tokens.css";
import "./design/reset.css";
import "./design/base.css";
import "./design/themes/dark.css";
import "./i18n";
import "./app/app.css";
import "./features/terminal/terminal.css";
import "./features/workspace/workspace.css";

import { App } from "./app/App";

const root = document.getElementById("root");
if (!root) throw new Error("missing #root");

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
