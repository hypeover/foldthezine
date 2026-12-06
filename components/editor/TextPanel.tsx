"use client";

import { useProjectStore } from "@/lib/store";
import { FONTS } from "@/lib/fonts";
import { AlignCenter, AlignLeft, AlignRight, Bold, Italic, Trash2 } from "lucide-react";
import type { TextAlign } from "@/lib/types";

export default function TextPanel() {
  const selectedId = useProjectStore((s) => s.selectedId);
  const text = useProjectStore((s) =>
    s.spreads[s.currentSpreadIndex]?.texts.find((t) => t.id === s.selectedId)
  );
  const update = useProjectStore((s) => s.updateTextInCurrentSpread);
  const removeSelected = useProjectStore((s) => s.removeSelected);

  if (!text || !selectedId) return null;

  const toggle = (active: boolean) =>
    `p-1.5 rounded border transition-colors ${
      active ? "bg-primary text-primary-foreground border-primary" : "border-gray-200 hover:bg-gray-100"
    }`;

  const aligns: { value: TextAlign; icon: React.ReactNode }[] = [
    { value: "left", icon: <AlignLeft size={14} /> },
    { value: "center", icon: <AlignCenter size={14} /> },
    { value: "right", icon: <AlignRight size={14} /> },
  ];

  return (
    <div className="flex flex-col gap-3 p-4 border-b border-gray-200">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium">Tekst</h3>
        <button
          onClick={removeSelected}
          className="text-red-600 hover:bg-red-50 rounded p-1"
          title="Usuń tekst"
        >
          <Trash2 size={14} />
        </button>
      </div>

      <textarea
        key={text.id}
        value={text.text}
        onChange={(e) => update(text.id, { text: e.target.value })}
        rows={3}
        className="w-full rounded-md border border-gray-200 p-2 text-sm resize-y"
        placeholder="Wpisz tekst…"
      />

      <div className="grid grid-cols-2 gap-1 max-h-48 overflow-y-auto pr-1">
        {FONTS.map((f) => (
          <button
            key={f.key}
            onClick={() => update(text.id, { fontKey: f.key })}
            className={`text-left truncate px-2 py-1 rounded border text-sm transition-colors ${
              text.fontKey === f.key ? "border-primary bg-primary/10" : "border-gray-200 hover:bg-gray-100"
            }`}
            style={{ fontFamily: `"${f.family}", sans-serif` }}
            title={f.label}
          >
            {f.label}
          </button>
        ))}
      </div>

      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Rozmiar: {Math.round(text.fontSize)} px
        <input
          type="range"
          min={8}
          max={240}
          value={text.fontSize}
          onChange={(e) => update(text.id, { fontSize: Number(e.target.value) })}
        />
      </label>

      <label className="flex flex-col gap-1 text-xs text-muted-foreground">
        Interlinia: {text.lineHeight.toFixed(2)}
        <input
          type="range"
          min={0.8}
          max={2.5}
          step={0.05}
          value={text.lineHeight}
          onChange={(e) => update(text.id, { lineHeight: Number(e.target.value) })}
        />
      </label>

      <div className="flex items-center gap-1">
        {aligns.map((a) => (
          <button
            key={a.value}
            className={toggle(text.align === a.value)}
            onClick={() => update(text.id, { align: a.value })}
            title={`Wyrównanie: ${a.value}`}
          >
            {a.icon}
          </button>
        ))}
        <span className="w-2" />
        <button
          className={toggle(text.bold)}
          onClick={() => update(text.id, { bold: !text.bold })}
          title="Pogrubienie"
        >
          <Bold size={14} />
        </button>
        <button
          className={toggle(text.italic)}
          onClick={() => update(text.id, { italic: !text.italic })}
          title="Kursywa"
        >
          <Italic size={14} />
        </button>
        <input
          type="color"
          value={text.color}
          onChange={(e) => update(text.id, { color: e.target.value })}
          className="ml-auto h-8 w-10 cursor-pointer rounded border border-gray-200 bg-transparent p-0.5"
          title="Kolor"
        />
      </div>
    </div>
  );
}
