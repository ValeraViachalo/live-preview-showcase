"use client";

import { useEffect, useRef, useState } from "react";

// The badge of the live preview: switches the click-to-edit frames off and
// on without leaving the preview. Off, a click on a text or a link does what
// it does on the live site; the page still shows drafts and follows edits.
//
// The switch itself belongs to Sanity's <VisualEditing>: it starts on with
// every load of the Studio, and flips on the "Edit" switch in the Studio
// toolbar (a "presentation/toggle-overlay" message to this frame), on Alt
// held down, and on Cmd/Ctrl+\. It has no API, so the badge presses that
// last hotkey and follows all three to show the state — the same rules as in
// @sanity/visual-editing (OverlaysController). Re-check on its major update.

// The Studio's switch. Sent once, in the older "channels" format, which
// <VisualEditing> rewrites into the comlink one in place — this listener may
// run before or after it, so both are taken
const TOGGLE_MESSAGES = ["presentation/toggleOverlay", "presentation/toggle-overlay"];
const DOMAINS = ["sanity/channels", "sanity/comlink"];

const isMac = () => /Mac|iPod|iPhone|iPad/.test(window.navigator.platform);
const isToggleHotkey = (event) =>
  event.key === "\\" && (isMac() ? event.metaKey : event.ctrlKey);

export default function EditToggle() {
  const [editing, setEditing] = useState(true);
  const altPressed = useRef(false);

  useEffect(() => {
    const flip = () => setEditing((value) => !value);

    const onKeyDown = (event) => {
      if (event.key === "Alt" && !event.ctrlKey && !event.metaKey && !event.shiftKey) {
        if (!altPressed.current) {
          altPressed.current = true;
          flip();
        }
      }
      if (isToggleHotkey(event)) flip();
    };
    const onKeyUp = (event) => {
      if (event.key === "Alt" && altPressed.current) {
        altPressed.current = false;
        flip();
      }
    };
    const onBlur = () => {
      if (!altPressed.current) return;
      altPressed.current = false;
      flip();
    };
    const onMessage = ({ data }) => {
      if (DOMAINS.includes(data?.domain) && TOGGLE_MESSAGES.includes(data.type)) {
        flip();
      }
    };

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", onBlur);
    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("message", onMessage);
    };
  }, []);

  // The hotkey reaches <VisualEditing> and the listener above alike
  const toggle = () => {
    const mac = isMac();
    window.dispatchEvent(
      new KeyboardEvent("keydown", { key: "\\", metaKey: mac, ctrlKey: !mac })
    );
  };

  return (
    <button
      type="button"
      aria-pressed={editing}
      title="Hold Alt to switch it off for a moment"
      className="draft-badge"
      onClick={toggle}
    >
      {editing ? "Click to edit: on" : "Click to edit: off"}
    </button>
  );
}
