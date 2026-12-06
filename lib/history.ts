import { useStore } from "zustand";
import { useProjectStore } from "./store";

// po cofnięciu/ponowieniu poprawiamy zaznaczenie i indeks rozkładówki
function fixupAfterTimeTravel() {
  const { spreads, currentSpreadIndex, selectedId } = useProjectStore.getState();
  const index = Math.min(currentSpreadIndex, spreads.length - 1);
  const spread = spreads[index];
  const stillThere =
    !!selectedId &&
    !!spread &&
    (spread.photos.some((p) => p.id === selectedId) || spread.texts.some((t) => t.id === selectedId));

  useProjectStore.setState({
    currentSpreadIndex: index,
    selectedId: stillThere ? selectedId : null,
  });
}

export function undo() {
  useProjectStore.temporal.getState().undo();
  fixupAfterTimeTravel();
}

export function redo() {
  useProjectStore.temporal.getState().redo();
  fixupAfterTimeTravel();
}

export function clearHistory() {
  useProjectStore.temporal.getState().clear();
}

export function useCanUndo(): boolean {
  return useStore(useProjectStore.temporal, (s) => s.pastStates.length > 0);
}

export function useCanRedo(): boolean {
  return useStore(useProjectStore.temporal, (s) => s.futureStates.length > 0);
}
