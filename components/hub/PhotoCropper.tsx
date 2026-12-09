"use client";

import { useEffect, useRef, useState } from "react";

const OUT = 512; // saved photo size in pixels (square)
const BOX = 240; // crop window size on screen

/**
 * Pick a photo, then drag and zoom it inside a round frame. On save, the form sends the
 * cropped square (it shows round everywhere). Without JavaScript it is a plain file picker.
 */
export default function PhotoCropper({ name = "photo" }: { name?: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const original = useRef<File | null>(null);

  // Scale so the photo's short side fills the frame at zoom 1.
  const base = img ? BOX / Math.min(img.naturalWidth, img.naturalHeight) : 1;
  const w = img ? img.naturalWidth * base * zoom : 0;
  const h = img ? img.naturalHeight * base * zoom : 0;
  const clamp = (p: { x: number; y: number }) => ({
    x: Math.min(0, Math.max(BOX - w, p.x)),
    y: Math.min(0, Math.max(BOX - h, p.y)),
  });

  const onPick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith("image/")) return;
    original.current = file;
    setSrc(URL.createObjectURL(file));
  };

  useEffect(() => {
    if (!src) return;
    const i = new Image();
    i.onload = () => {
      const b = BOX / Math.min(i.naturalWidth, i.naturalHeight);
      setImg(i);
      setZoom(1);
      setPos({ x: (BOX - i.naturalWidth * b) / 2, y: (BOX - i.naturalHeight * b) / 2 });
    };
    i.src = src;
    return () => URL.revokeObjectURL(src);
  }, [src]);

  // Keep the photo covering the frame when zooming.
  useEffect(() => setPos((p) => clamp(p)), [zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  // Put the cropped square into the file field, so the normal form submit uploads it.
  useEffect(() => {
    if (!img || !input.current) return;
    const t = setTimeout(() => {
      const canvas = document.createElement("canvas");
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const s = OUT / BOX;
      ctx.drawImage(img, pos.x * s, pos.y * s, w * s, h * s);
      canvas.toBlob((blob) => {
        if (!blob || !input.current) return;
        try {
          const dt = new DataTransfer();
          dt.items.add(new File([blob], "photo.jpg", { type: "image/jpeg" }));
          input.current.files = dt.files;
        } catch {
          /* Older browsers: the original photo uploads uncropped. */
        }
      }, "image/jpeg", 0.9);
    }, 150);
    return () => clearTimeout(t);
  }, [img, pos, w, h]);

  const start = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
  };
  const move = (e: React.PointerEvent) => {
    if (!drag.current) return;
    setPos(clamp({ x: drag.current.px + e.clientX - drag.current.x, y: drag.current.py + e.clientY - drag.current.y }));
  };

  return (
    <div className="cropper">
      <input ref={input} type="file" name={name} accept="image/*" onChange={onPick} />
      {img && src && (
        <div className="cropper-ui">
          <div
            className="cropper-frame"
            style={{ width: BOX, height: BOX }}
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={() => (drag.current = null)}
            onPointerCancel={() => (drag.current = null)}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" draggable={false} style={{ width: w, height: h, transform: `translate(${pos.x}px, ${pos.y}px)` }} />
          </div>
          <label className="cropper-zoom">
            Zoom
            <input type="range" min={1} max={4} step={0.01} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} />
          </label>
          <p className="soft small">Drag the photo to position it. Press Save to keep it.</p>
        </div>
      )}
    </div>
  );
}
