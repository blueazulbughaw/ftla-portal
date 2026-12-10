"use client";

import { useEffect, useState } from "react";
import { autosaveEvent } from "@/app/manage/actions";

type Status = "idle" | "waiting" | "saving" | "saved" | "error";

/**
 * Saves the event form by itself shortly after any change: a switch, a tick, typing, or adding,
 * moving or removing a row. Shows whether everything is saved.
 */
export default function AutoSave({ formId }: { formId: string }) {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const form = document.getElementById(formId) as HTMLFormElement | null;
    if (!form) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let busy = false;
    let again = false;
    let unsaved = false;

    const run = async () => {
      if (busy) {
        again = true;
        return;
      }
      busy = true;
      unsaved = false;
      setStatus("saving");
      try {
        const res = await autosaveEvent(new FormData(form));
        setStatus(res.ok ? "saved" : "error");
        setError(res.error ?? "");
        if (!res.ok) unsaved = true;
      } catch {
        unsaved = true;
        setStatus("error");
        setError("Couldn't reach the server. Check your connection.");
      }
      busy = false;
      if (again) {
        again = false;
        run();
      }
    };
    const schedule = (wait = 900) => {
      unsaved = true;
      setStatus("waiting");
      clearTimeout(timer);
      timer = setTimeout(run, wait);
    };
    const belongs = (t: EventTarget | null) => {
      const el = t as HTMLInputElement | null;
      return Boolean(el && (el.form === form || form.contains(el)));
    };
    const onInput = (e: Event) => belongs(e.target) && schedule();
    // Adding, moving or removing a row changes hidden fields without an input event.
    const onClick = (e: MouseEvent) => {
      const b = (e.target as HTMLElement).closest?.("button[type=button]");
      if (b && form.contains(b) && !b.closest(".he-head, .he-foot, .ed-tabs-wrap")) setTimeout(() => schedule(), 0);
    };
    const onLeave = (e: BeforeUnloadEvent) => {
      if (unsaved || busy) e.preventDefault();
    };
    document.addEventListener("input", onInput, true);
    document.addEventListener("change", onInput, true);
    form.addEventListener("click", onClick);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("change", onInput, true);
      form.removeEventListener("click", onClick);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [formId]);

  const text =
    status === "saving" || status === "waiting"
      ? "Saving…"
      : status === "error"
        ? `Not saved: ${error}`
        : status === "saved"
          ? "All changes saved"
          : "Changes save automatically";
  return (
    <span className={`autosave ${status}`} role="status" aria-live="polite">
      {text}
    </span>
  );
}
