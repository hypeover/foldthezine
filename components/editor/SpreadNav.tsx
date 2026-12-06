"use client";

import { useProjectStore } from "@/lib/store";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight, Plus, Trash2 } from "lucide-react";

export default function SpreadNav() {
  const { spreads, currentSpreadIndex, setCurrentSpreadIndex, addSpread, removeSpread } =
    useProjectStore();
  const current = spreads[currentSpreadIndex];
  const isCover = current.rightPageNumber === undefined;
  const isEmpty = current.photos.length === 0 && current.texts.length === 0;

  const handleRemove = () => {
    if (!isEmpty && !window.confirm("Usunąć tę rozkładówkę razem z jej zawartością? (Ctrl+Z cofnie)")) {
      return;
    }
    removeSpread(currentSpreadIndex);
  };

  const label = isCover
    ? currentSpreadIndex === 0
      ? `Okładka przednia (str. ${current.leftPageNumber})`
      : `Okładka tylna (str. ${current.leftPageNumber})`
    : `Strony ${current.leftPageNumber}–${current.rightPageNumber}`;

  return (
    <div className="flex items-center gap-3 mb-2">
      <Button
        variant="outline"
        size="icon"
        disabled={currentSpreadIndex === 0}
        onClick={() => setCurrentSpreadIndex(currentSpreadIndex - 1)}
      >
        <ChevronLeft size={16} />
      </Button>

      <span className="text-sm text-muted-foreground min-w-[180px] text-center">
        {label} ({currentSpreadIndex + 1}/{spreads.length})
      </span>

      <Button
        variant="outline"
        size="icon"
        disabled={currentSpreadIndex === spreads.length - 1}
        onClick={() => setCurrentSpreadIndex(currentSpreadIndex + 1)}
      >
        <ChevronRight size={16} />
      </Button>

      <Button variant="ghost" size="sm" onClick={addSpread} className="ml-2">
        <Plus size={16} className="mr-1" />
        Dodaj rozkładówkę
      </Button>

      <Button variant="ghost" size="sm" disabled={isCover} onClick={handleRemove}>
        <Trash2 size={16} className="mr-1" />
        Usuń rozkładówkę
      </Button>
    </div>
  );
}
