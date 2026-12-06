"use client";

import { useEffect, useRef, useState } from "react";
import { useProjectStore } from "@/lib/store";
import { renderSpreadThumbnail } from "@/lib/renderPreview";
import type { Spread } from "@/lib/types";

function Thumb({
  spread,
  index,
  active,
  onClick,
}: {
  spread: Spread;
  index: number;
  active: boolean;
  onClick: () => void;
}) {
  const [src, setSrc] = useState<string | null>(null);
  const ref = useRef<HTMLButtonElement>(null);

  // miniatura przeliczana po chwili spokoju (spread ma nową tożsamość przy każdej zmianie)
  useEffect(() => {
    let alive = true;
    const timer = setTimeout(() => {
      renderSpreadThumbnail(spread)
        .then((url) => alive && setSrc(url))
        .catch(() => {});
    }, 250);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [spread]);

  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "smooth" });
  }, [active]);

  const isCover = spread.rightPageNumber === undefined;
  const label = isCover
    ? index === 0
      ? "Okładka"
      : "Tył"
    : `${spread.leftPageNumber}–${spread.rightPageNumber}`;

  return (
    <button
      ref={ref}
      onClick={onClick}
      className={`flex flex-col items-center gap-1 shrink-0 rounded-md p-1 transition-colors ${
        active ? "bg-primary/10 ring-2 ring-primary" : "hover:bg-gray-100"
      }`}
    >
      <div
        className="bg-white border border-gray-200 shadow-sm overflow-hidden"
        style={{ width: isCover ? 80 : 160, height: 113 }}
      >
        {src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt={`Rozkładówka ${label}`} className="w-full h-full object-cover" />
        )}
      </div>
      <span className="text-[11px] text-muted-foreground">{label}</span>
    </button>
  );
}

export default function SpreadStrip() {
  const spreads = useProjectStore((s) => s.spreads);
  const currentSpreadIndex = useProjectStore((s) => s.currentSpreadIndex);
  const setCurrentSpreadIndex = useProjectStore((s) => s.setCurrentSpreadIndex);

  return (
    <div className="flex gap-2 overflow-x-auto pb-1 pt-1 border-t border-gray-200">
      {spreads.map((spread, i) => (
        <Thumb
          key={spread.id}
          spread={spread}
          index={i}
          active={i === currentSpreadIndex}
          onClick={() => setCurrentSpreadIndex(i)}
        />
      ))}
    </div>
  );
}
