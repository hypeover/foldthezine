import { useEffect } from "react";
import { useProjectStore } from "@/lib/store";
import { redo, undo } from "@/lib/history";
import { NUDGE, NUDGE_BIG } from "@/lib/constants";

interface Options {
  cropping: boolean;
  onApplyCrop: () => void;
  onCancelCrop: () => void;
}

export function useEditorShortcuts({ cropping, onApplyCrop, onCancelCrop }: Options) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const inTextarea = target.tagName === "TEXTAREA";
      const typing = inTextarea || target.tagName === "INPUT" || target.isContentEditable;

      const mod = e.ctrlKey || e.metaKey;
      const key = e.key.toLowerCase();
      const store = useProjectStore.getState();

      // undo/redo działa też w polu tekstu (jego zmiany są w historii projektu)
      if (mod && key === "z") {
        if (target.tagName === "INPUT") return;
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && key === "y") {
        if (target.tagName === "INPUT") return;
        e.preventDefault();
        redo();
        return;
      }

      if (typing) return;

      if (cropping) {
        if (e.key === "Enter") {
          e.preventDefault();
          onApplyCrop();
        } else if (e.key === "Escape") {
          e.preventDefault();
          onCancelCrop();
        }
        return;
      }

      if (mod && key === "d") {
        e.preventDefault();
        store.duplicateSelected();
        return;
      }

      if ((e.key === "Delete" || e.key === "Backspace") && store.selectedId) {
        e.preventDefault();
        store.removeSelected();
        return;
      }

      if (e.key === "Escape") {
        store.setSelectedId(null);
        return;
      }

      if (store.selectedId && e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? NUDGE_BIG : NUDGE;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        store.nudgeSelected(dx, dy);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [cropping, onApplyCrop, onCancelCrop]);
}
