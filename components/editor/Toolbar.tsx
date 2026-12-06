"use client";

import { Button } from "@/components/ui/button";
import { useProjectStore } from "@/lib/store";
import { redo, undo, useCanRedo, useCanUndo } from "@/lib/history";
import ExportButton from "./ExportButton";
import PreviewFlipbook from "./PreviewFlipbook";
import {
  Check,
  Copy,
  Crop,
  FilePlus,
  FolderOpen,
  Frame,
  ImagePlus,
  Magnet,
  Maximize,
  Move,
  Redo2,
  Save,
  Scaling,
  Trash2,
  Type,
  Undo2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

interface ToolbarProps {
  zoom: number;
  cropping: boolean;
  canCrop: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onAddPhoto: () => void;
  onAddText: () => void;
  onStartCrop: () => void;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
  onSaveProject: () => void;
  onOpenProject: () => void;
  onReset: () => void;
}

export default function Toolbar(p: ToolbarProps) {
  const selectedId = useProjectStore((s) => s.selectedId);
  const snapDrag = useProjectStore((s) => s.snapDrag);
  const snapResize = useProjectStore((s) => s.snapResize);
  const showSafeMargin = useProjectStore((s) => s.showSafeMargin);
  const setSnapDrag = useProjectStore((s) => s.setSnapDrag);
  const setSnapResize = useProjectStore((s) => s.setSnapResize);
  const setShowSafeMargin = useProjectStore((s) => s.setShowSafeMargin);
  const removeSelected = useProjectStore((s) => s.removeSelected);
  const duplicateSelected = useProjectStore((s) => s.duplicateSelected);
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();

  const toggleVariant = (on: boolean) => (on ? "default" : "outline");

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap gap-2 items-center">
        <Button variant="outline" size="icon" disabled={!canUndo} onClick={undo} title="Cofnij (Ctrl+Z)">
          <Undo2 size={14} />
        </Button>
        <Button
          variant="outline"
          size="icon"
          disabled={!canRedo}
          onClick={redo}
          title="Ponów (Ctrl+Shift+Z / Ctrl+Y)"
        >
          <Redo2 size={14} />
        </Button>

        <span className="w-px h-6 bg-gray-200" />

        <Button variant="outline" size="sm" onClick={p.onAddPhoto}>
          <ImagePlus size={14} className="mr-2" />
          Zdjęcie
        </Button>
        <Button variant="outline" size="sm" onClick={p.onAddText}>
          <Type size={14} className="mr-2" />
          Tekst
        </Button>

        {p.cropping ? (
          <>
            <Button size="sm" onClick={p.onApplyCrop} title="Zastosuj kadr (Enter)">
              <Check size={14} className="mr-2" />
              Zastosuj kadr
            </Button>
            <Button variant="outline" size="sm" onClick={p.onCancelCrop} title="Anuluj (Esc)">
              <X size={14} className="mr-2" />
              Anuluj
            </Button>
          </>
        ) : (
          <Button variant="outline" size="sm" disabled={!p.canCrop} onClick={p.onStartCrop}>
            <Crop size={14} className="mr-2" />
            Kadruj
          </Button>
        )}

        <Button
          variant="outline"
          size="sm"
          disabled={!selectedId}
          onClick={duplicateSelected}
          title="Duplikuj (Ctrl+D)"
        >
          <Copy size={14} className="mr-2" />
          Duplikuj
        </Button>
        <Button variant="destructive" size="sm" disabled={!selectedId} onClick={removeSelected}>
          <Trash2 size={14} className="mr-2" />
          Usuń
        </Button>

        <span className="w-px h-6 bg-gray-200" />

        <Button
          variant={toggleVariant(snapDrag)}
          size="sm"
          aria-pressed={snapDrag}
          onClick={() => setSnapDrag(!snapDrag)}
          title="Przyciąganie do krawędzi i środka podczas przesuwania"
        >
          <Magnet size={14} className="mr-1" />
          <Move size={14} className="mr-2" />
          Przesuwanie
        </Button>
        <Button
          variant={toggleVariant(snapResize)}
          size="sm"
          aria-pressed={snapResize}
          onClick={() => setSnapResize(!snapResize)}
          title="Przyciąganie do krawędzi i środka podczas zmiany rozmiaru"
        >
          <Magnet size={14} className="mr-1" />
          <Scaling size={14} className="mr-2" />
          Rozmiar
        </Button>
        <Button
          variant={toggleVariant(showSafeMargin)}
          size="sm"
          aria-pressed={showSafeMargin}
          onClick={() => setShowSafeMargin(!showSafeMargin)}
          title="Margines bezpieczny (10 mm): linie pomocnicze i przyciąganie"
        >
          <Frame size={14} className="mr-2" />
          Margines
        </Button>

        <div className="flex items-center gap-1 ml-auto">
          <Button variant="outline" size="icon" onClick={p.onZoomOut}>
            <ZoomOut size={14} />
          </Button>
          <span className="text-xs text-muted-foreground w-12 text-center">
            {Math.round(p.zoom * 100)}%
          </span>
          <Button variant="outline" size="icon" onClick={p.onZoomIn}>
            <ZoomIn size={14} />
          </Button>
          <Button variant="outline" size="icon" onClick={p.onFit} title="Dopasuj widok">
            <Maximize size={14} />
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 items-center">
        <ExportButton />
        <PreviewFlipbook />
        <Button variant="outline" size="sm" onClick={p.onSaveProject} title="Zapisz projekt do pliku">
          <Save size={14} className="mr-2" />
          Zapisz projekt
        </Button>
        <Button variant="outline" size="sm" onClick={p.onOpenProject} title="Wczytaj projekt z pliku">
          <FolderOpen size={14} className="mr-2" />
          Otwórz projekt
        </Button>
        <Button variant="outline" size="sm" onClick={p.onReset}>
          <FilePlus size={14} className="mr-2" />
          Nowy projekt
        </Button>
      </div>
    </div>
  );
}
