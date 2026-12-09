"use client";

import { useEffect, useRef, useState } from "react";

type Slide = { title: string; image: string; chapter?: string };

/** The day's slides: arrow keys, swipe, a section picker and a strip of every slide. */
export default function SlideViewer({ slides }: { slides: Slide[] }) {
  const [i, setI] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  const startX = useRef<number | null>(null);
  const chapters = [...new Set(slides.map((s) => s.chapter).filter(Boolean))] as string[];
  const go = (n: number) => setI(Math.max(0, Math.min(slides.length - 1, n)));
  const s = slides[i];

  // Keep the current thumbnail in view without scrolling the page.
  useEffect(() => {
    const el = strip.current?.children[i] as HTMLElement | undefined;
    if (el && strip.current) strip.current.scrollTo({ left: el.offsetLeft - strip.current.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  }, [i]);

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowRight") { e.preventDefault(); go(i + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); go(i - 1); }
  };

  return (
    <div className="ev-slides" tabIndex={0} onKeyDown={onKey} aria-roledescription="carousel" aria-label="Slides">
      {chapters.length > 1 && (
        <label className="ev-chapter">
          <span className="sr-only">Jump to a section</span>
          <select value={s.chapter ?? ""} onChange={(e) => go(slides.findIndex((x) => x.chapter === e.target.value))}>
            {chapters.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      )}
      <div
        className="ev-slide"
        onPointerDown={(e) => { startX.current = e.clientX; }}
        onPointerUp={(e) => {
          if (startX.current === null) return;
          const dx = e.clientX - startX.current;
          startX.current = null;
          if (Math.abs(dx) > 40) go(i + (dx < 0 ? 1 : -1));
        }}
      >
        <img src={s.image} alt={s.title} draggable={false} />
      </div>
      <div className="ev-slide-bar">
        <button type="button" className="btn small" onClick={() => go(i - 1)} disabled={i === 0} aria-label="Previous slide">←</button>
        <p aria-live="polite"><b>{s.title}</b> <span className="soft">{i + 1} of {slides.length}</span></p>
        <button type="button" className="btn small" onClick={() => go(i + 1)} disabled={i === slides.length - 1} aria-label="Next slide">→</button>
      </div>
      <div className="ev-thumbs" ref={strip}>
        {slides.map((x, n) => (
          <button key={x.image} type="button" onClick={() => go(n)} aria-label={`Slide ${n + 1}: ${x.title}`} aria-current={n === i || undefined}>
            <img src={x.image} alt="" loading="lazy" />
          </button>
        ))}
      </div>
    </div>
  );
}
