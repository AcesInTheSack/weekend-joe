import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { WeekendJoe } from "../src/components/weekend-joe";
import "../src/styles.css";

const root = document.getElementById("root");
if (!root) throw new Error("Missing root");

createRoot(root).render(
  <StrictMode>
    <WeekendJoe />
  </StrictMode>,
);
