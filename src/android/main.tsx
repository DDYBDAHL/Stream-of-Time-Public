import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AndroidShell } from "@/components/android-shell";
import "../styles.css";

const rootEl = document.getElementById("root");
if (rootEl) {
  createRoot(rootEl).render(
    <StrictMode>
      <AndroidShell />
    </StrictMode>,
  );
}
