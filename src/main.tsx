import { StrictMode, useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import "./base.css";
import Lab from "./Lab";

const themeKey = "kg:theme";

function getInitialDark(): boolean {
  try {
    const saved = localStorage.getItem(themeKey);
    if (saved === "dark") return true;
    if (saved === "light") return false;
  } catch {
    // ignore storage errors
  }
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false;
}

function App() {
  const [dark, setDark] = useState(getInitialDark);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    try {
      localStorage.setItem(themeKey, dark ? "dark" : "light");
    } catch {
      // ignore storage errors
    }
  }, [dark]);

  return (
    <>
      <button
        type="button"
        className="themeToggle"
        onClick={() => setDark((d) => !d)}
        aria-label={dark ? "Switch to light mode" : "Switch to dark mode"}
        title={dark ? "Switch to light mode" : "Switch to dark mode"}
      >
        {dark ? "☀ Light" : "☾ Dark"}
      </button>
      <Lab />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
