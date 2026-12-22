import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { WeekendJoe } from "../src/components/weekend-joe";
import { art } from "../src/game/assets";
import "../src/styles.css";

document.documentElement.style.setProperty("--yard", `url("${art("art/yard.jpg")}")`);

const root = document.getElementById("root");
if (!root) throw new Error("Missing root");

createRoot(root).render(
  <StrictMode>
    <WeekendJoe />
  </StrictMode>,
);
