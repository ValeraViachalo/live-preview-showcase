"use client";
import { useEffect } from "react";
import { useVisualEditingEnvironment } from "next-sanity/hooks";

// Locks draft mode to the Studio's Presentation tool.
//
// The draft-mode cookie survives after an editor closes the Studio, so opening
// the preview site directly in a normal tab would keep showing drafts (and
// URL params like ?sanity-preview-perspective=drafts would keep working).
//
// useVisualEditingEnvironment() reports where the page is running:
//   "presentation-iframe" / "presentation-window" → inside the Studio, keep it
//   null                                          → still handshaking, wait
//   "standalone"                                  → a plain tab → exit drafts
//
// Only rendered while draft mode is enabled (see layout).
export default function DraftModeGuard() {
  const environment = useVisualEditingEnvironment();

  useEffect(() => {
    if (environment !== "standalone") return;
    // Debounced: a slow Studio handshake reports "standalone" for a moment
    // before flipping to "presentation-iframe" — if that happens the effect
    // re-runs and the cleanup cancels the redirect.
    const timeout = setTimeout(() => {
      const url = new URL("/api/draft-mode/disable", window.location.origin);
      // Come back to the same page, but without any sanity-preview-* params.
      url.searchParams.set("redirect", window.location.pathname);
      window.location.replace(url);
    }, 2000);
    return () => clearTimeout(timeout);
  }, [environment]);

  return null;
}
