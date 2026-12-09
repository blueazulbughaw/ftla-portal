"use client";

import { useState } from "react";
import Icon, { type AnyIcon } from "@/components/Icon";

/**
 * One event section as a card, in the same style as the Homepage sections editor: a coloured icon,
 * its name, an on/off switch and Edit. Its settings stay in the page while closed, so they always save.
 */
export default function SectionCard({
  k,
  label,
  help,
  icon,
  tint,
  defaultOn,
  always = false,
  defaultOpen = false,
  id,
  children,
}: {
  k: string;
  label: string;
  help: string;
  icon: AnyIcon;
  tint: string;
  defaultOn?: boolean;
  always?: boolean;
  defaultOpen?: boolean;
  id?: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const hasBody = Boolean(children);
  return (
    <div className={`he-card ev-sec-card ${open ? "is-open" : ""} ${always ? "is-always" : ""}`} id={id}>
      <div className="he-head">
        <span className={`he-ico ${tint}`}><Icon name={icon} size={20} /></span>
        <button type="button" className="he-name" onClick={() => hasBody && setOpen(!open)} aria-expanded={hasBody ? open : undefined}>
          <b>{label}</b>
          <span className="soft small">{help}</span>
        </button>
        <span className="he-tools">
          {always ? (
            <>
              <input type="hidden" name="features" value={k} />
              <span className="pill">Always on</span>
            </>
          ) : (
            <label className="switch" title={`Switch ${label} on or off`}>
              <input
                type="checkbox"
                role="switch"
                name="features"
                value={k}
                defaultChecked={defaultOn}
                onChange={(e) => {
                  if (!e.target.checked) return;
                  // Switching a section on also puts it on the public event page (untick inside Edit to keep it hub-only).
                  const tick = e.target.closest(".ev-sec-card")?.querySelector<HTMLInputElement>("input[name=public_sections]");
                  if (tick) tick.checked = true;
                  if (hasBody) setOpen(true);
                }}
                aria-label={`${label} on`}
              />
              <span aria-hidden="true" />
            </label>
          )}
          {hasBody && (
            <button type="button" className="btn small ghost-plain he-edit" onClick={() => setOpen(!open)}>
              {open ? "Done" : "Edit"}
            </button>
          )}
        </span>
      </div>
      {hasBody && (
        <div className="he-body form">
          {children}
          <div className="row he-foot">
            <span />
            <button type="button" className="btn small" onClick={() => setOpen(false)}>Done</button>
          </div>
        </div>
      )}
    </div>
  );
}
