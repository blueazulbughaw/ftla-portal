"use client";

import { useState } from "react";

/** A link shown in full with a button that copies it, ready to paste into an email or text. */
export default function CopyLink({ url }: { url: string }) {
  const [done, setDone] = useState(false);
  return (
    <div className="row">
      <input readOnly value={url} aria-label="Invite link" onFocus={(e) => e.currentTarget.select()} style={{ flex: 1 }} />
      <button
        type="button"
        className="btn small"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setDone(true);
            setTimeout(() => setDone(false), 2000);
          } catch {
            // Clipboard blocked: the link is still there to select and copy by hand.
          }
        }}
      >
        {done ? "Copied" : "Copy link"}
      </button>
    </div>
  );
}
