"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { prayFor, unpray } from "@/app/hub/prayer-actions";

/**
 * The 🙏 Pray button under a prayer request (the only emoji in Community Prayers). Tapping it turns it into "Prayed" and opens a box to
 * add your prayer, which only the requester will read. Tapping it again takes it back and hides the box.
 */
export default function PrayButton({ requestId, prayed, message }: { requestId: string; prayed: boolean; message: string | null }) {
  const router = useRouter();
  const [on, setOn] = useState(prayed);
  const [text, setText] = useState(message ?? "");
  const [saved, setSaved] = useState(message ?? "");
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  const toggle = () => {
    const next = !on;
    setOn(next);
    setNote("");
    start(async () => {
      const r = next ? await prayFor(requestId, null) : await unpray(requestId);
      if (r.error) {
        setOn(!next);
        setNote(r.error);
        return;
      }
      if (!next) {
        setText("");
        setSaved("");
      }
      router.refresh();
    });
  };

  const save = () => {
    start(async () => {
      const r = await prayFor(requestId, text);
      if (r.error) return setNote(r.error);
      setSaved(text.trim());
      setNote(text.trim() ? "Your prayer was sent. Only they can read it." : "");
      router.refresh();
    });
  };

  return (
    <div className="pray">
      <button type="button" className={`pray-btn ${on ? "on" : ""}`} aria-pressed={on} onClick={toggle} disabled={pending}>
        <span aria-hidden="true">🙏</span> {on ? "Prayed" : "Pray"}
      </button>
      {on && (
        <div className="pray-box">
          <label>
            Add your prayer <span className="soft small">(optional, only they will read it)</span>
            <textarea rows={3} maxLength={1000} value={text} onChange={(e) => setText(e.target.value)} placeholder="Lord, I lift up…" />
          </label>
          <p className="row">
            <button type="button" className="btn small" onClick={save} disabled={pending || text.trim() === saved}>
              {saved ? "Update my prayer" : "Send my prayer"}
            </button>
          </p>
        </div>
      )}
      {note && <p className="soft small" role="status">{note}</p>}
    </div>
  );
}
