"use client";

import { useEffect, useState } from "react";

/** Days, hours, minutes and seconds until an event starts. Shows nothing once it has started. */
export default function Countdown({ to }: { to: string }) {
  const target = new Date(to).getTime();
  // Starts empty so the server and the browser render the same thing; the clock fills in after load.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (now === null) return <div className="countdown" aria-hidden="true" />;
  const left = Math.floor((target - now) / 1000);
  if (left <= 0) return null;
  const parts: [number, string][] = [
    [Math.floor(left / 86400), "days"],
    [Math.floor((left % 86400) / 3600), "hours"],
    [Math.floor((left % 3600) / 60), "min"],
    [left % 60, "sec"],
  ];
  return (
    <div className="countdown" role="timer" aria-label={`Starts in ${parts[0][0]} days, ${parts[1][0]} hours and ${parts[2][0]} minutes`}>
      {parts.map(([n, label]) => (
        <span key={label}>
          <b>{String(n).padStart(2, "0")}</b>
          <small>{label}</small>
        </span>
      ))}
    </div>
  );
}
