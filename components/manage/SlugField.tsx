"use client";

import { useEffect, useState } from "react";
import { checkOrgSlug } from "@/app/manage/actions";

/**
 * The new organization's web address. As the leader types, it says whether the address is free,
 * already taken by another community, or kept for the site itself (like "join" or "hub").
 */
export default function SlugField() {
  const [value, setValue] = useState("");
  const [host, setHost] = useState("");
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  useEffect(() => setHost(window.location.host), []);

  useEffect(() => {
    if (!value.trim()) {
      setStatus(null);
      return;
    }
    let live = true;
    // Wait until they pause typing, then ask once.
    const t = setTimeout(async () => {
      const r = await checkOrgSlug(value);
      if (live) setStatus(r.message ? { ok: r.ok, message: r.message } : null);
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [value]);

  return (
    <>
      <span className="slug-field">
        <span className="soft">{host ? `${host}/` : "/"}</span>
        <input
          name="slug"
          maxLength={60}
          placeholder="ftla"
          pattern="[a-z0-9-]*"
          value={value}
          onChange={(e) => setValue(e.target.value.toLowerCase())}
          aria-describedby="slug-status"
          aria-invalid={status ? !status.ok : undefined}
        />
      </span>
      <span id="slug-status" className="soft small hint" aria-live="polite">
        {status ? (
          <span className={status.ok ? "ok-text" : "error-text"}>{status.ok ? "✓ " : "✗ "}{status.message}</span>
        ) : (
          "Lowercase letters, numbers and dashes. Leave empty to use the name."
        )}
      </span>
    </>
  );
}
