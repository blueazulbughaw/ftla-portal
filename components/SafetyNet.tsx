"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";

/** Button words that delete or take something away. These always ask first. */
const DESTRUCTIVE = /^(remove|delete|archive|purge|delete forever|turn off|cancel registration)\b/i;

const dirtyForms = new Set<HTMLFormElement>();
const LEAVE = "You have changes you haven't saved yet. Leave this page without saving?";

/**
 * Makes every form harder to get wrong, on every page:
 * - Remove, Delete and Archive buttons ask "Are you sure?" first.
 * - After pressing a button it shows a spinner and can't be pressed twice.
 * - Forms marked data-warn-unsaved ask before you leave with changes you haven't saved.
 */
export default function SafetyNet() {
  const path = usePathname();
  const search = useSearchParams();

  // A new page or a "Saved" message means the last save finished: clear the spinners.
  useEffect(() => {
    document.querySelectorAll("[data-busy]").forEach((el) => {
      el.removeAttribute("data-busy");
      (el as HTMLButtonElement).disabled = false;
    });
    document.querySelectorAll("form[aria-busy]").forEach((f) => f.removeAttribute("aria-busy"));
    dirtyForms.clear();
  }, [path, search]);

  useEffect(() => {
    const onSubmit = (e: SubmitEvent) => {
      const form = e.target as HTMLFormElement;
      const btn = e.submitter as HTMLButtonElement | null;
      const words = (btn?.textContent || btn?.value || "").trim();
      if (btn && DESTRUCTIVE.test(words) && !form.hasAttribute("data-no-confirm") && !btn.hasAttribute("data-no-confirm")) {
        if (!window.confirm(`Are you sure? "${words}" can't be undone.`)) {
          e.preventDefault();
          e.stopImmediatePropagation();
          return;
        }
      }
      dirtyForms.delete(form);
      // Search boxes and filters change the page instantly; no spinner needed.
      if ((form.method || "").toLowerCase() === "get" && !form.action.includes("/api/")) return;
      form.setAttribute("aria-busy", "true");
      if (btn) {
        // Disable just after the browser has read the button's name and value.
        setTimeout(() => {
          btn.setAttribute("data-busy", "true");
          btn.disabled = true;
        }, 0);
        // Some saves refresh the page without changing its address: never leave a button stuck.
        setTimeout(() => {
          btn.removeAttribute("data-busy");
          btn.disabled = false;
          form.removeAttribute("aria-busy");
        }, 8000);
      }
    };
    const onInput = (e: Event) => {
      // A field can belong to a form from outside it (the form= attribute), like the event Details card.
      const t = e.target as HTMLInputElement;
      const owner = t.form ?? (t.closest?.("form") as HTMLFormElement | null);
      const form = owner?.matches("[data-warn-unsaved]") ? owner : null;
      if (form) dirtyForms.add(form);
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if ([...dirtyForms].some((f) => f.isConnected)) {
        e.preventDefault();
        e.returnValue = LEAVE;
      }
    };
    // Links inside the app don't trigger the browser's own warning, so ask here.
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a || a.target === "_blank" || a.hasAttribute("download") || e.defaultPrevented) return;
      if (a.getAttribute("href")?.startsWith("#")) return;
      const open = [...dirtyForms].filter((f) => f.isConnected && !f.contains(a));
      if (open.length && !window.confirm(LEAVE)) {
        e.preventDefault();
        e.stopImmediatePropagation();
      } else if (open.length) dirtyForms.clear();
    };
    window.addEventListener("submit", onSubmit, true);
    window.addEventListener("input", onInput, true);
    window.addEventListener("change", onInput, true);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("submit", onSubmit, true);
      window.removeEventListener("input", onInput, true);
      window.removeEventListener("change", onInput, true);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("click", onClick, true);
    };
  }, []);

  return null;
}
