import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { HashRouter } from "react-router-dom";
import { SevidaThemeProvider } from "sevida-ui";
import "sevida-ui/fonts.css";
import { App } from "./App";
import { AccessProvider } from "./access";
import { AuthProvider } from "./auth";
import { GapsProvider } from "./careGaps";

// Demo only: start every page load with no remembered table settings (column choices, pins, saved views).
// Sign-in and care-gap actions live in sessionStorage and are kept, so a refresh does not log you out.
// The product tour (Version 16) keeps which screens were seen, so the tour opens only on the first visit: that one entry stays.
try {
  const tour = window.localStorage.getItem("sevida-tour-seen-v1");
  // Version 17 (Madigan POC, Member List story): a saved view must survive a refresh, so the Members list views of Version 17 stay.
  const keep: [string, string][] = [];
  for (let i = 0; i < window.localStorage.length; i++) {
    const k = window.localStorage.key(i);
    if (k && (k.startsWith("sevida-ui:views:members-v17-") || k.startsWith("sevida-ui:views:care-gaps-v17-") || k.startsWith("sevida-ui:views:care-gaps-v18-"))) keep.push([k, window.localStorage.getItem(k) ?? ""]);
  }
  window.localStorage.clear();
  keep.forEach(([k, v]) => window.localStorage.setItem(k, v));
  if (tour) window.localStorage.setItem("sevida-tour-seen-v1", tour);
} catch {
  /* storage blocked: nothing to clear */
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <SevidaThemeProvider>
      <AccessProvider>
        <AuthProvider>
          <GapsProvider>
            <HashRouter>
              <App />
            </HashRouter>
          </GapsProvider>
        </AuthProvider>
      </AccessProvider>
    </SevidaThemeProvider>
  </StrictMode>,
);
