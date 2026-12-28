import { VisualEditing } from "next-sanity/visual-editing";

import { SanityLive } from "@/lib/sanity/live";
import DraftModeGuard from "./DraftModeGuard";
import EditToggle from "./EditToggle";
import "./DraftMode.scss";

// Everything the live preview adds to a page. The root layout renders it only
// while draft mode is on (inside the Studio's Presentation tool), so a
// visitor's page carries none of it: no connection, no overlays, no token.
//
// - <SanityLive>: the connection to Sanity that re-renders the page as the
//   editor types
// - <VisualEditing>: reads the invisible pointers in the texts, draws the
//   click-to-edit frames and talks to the Studio around the page
// - <DraftModeGuard>: leaves draft mode when the page is opened on its own
// - <EditToggle>: the badge that switches the click-to-edit frames off and on
export default function DraftMode() {
  return (
    <>
      <SanityLive />
      <VisualEditing />
      <DraftModeGuard />
      <EditToggle />
    </>
  );
}
