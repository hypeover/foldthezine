import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { temporal } from "zundo";
import { PhotoElement, TextElement, Spread, LibraryPhoto } from "./types";
import { clearBlobs } from "./db";

interface ProjectState {
  spreads: Spread[];
  currentSpreadIndex: number;
  selectedId: string | null; // zdjęcie albo tekst na aktualnej rozkładówce
  library: LibraryPhoto[];

  // ustawienia widoku (nie wchodzą do historii undo)
  snapDrag: boolean;
  snapResize: boolean;
  showSafeMargin: boolean;

  setCurrentSpreadIndex: (index: number) => void;
  addSpread: () => void;
  removeSpread: (index: number) => void;

  addPhotoToCurrentSpread: (photo: PhotoElement) => void;
  updatePhotoInCurrentSpread: (id: string, attrs: Partial<PhotoElement>) => void;
  removePhotoFromCurrentSpread: (id: string) => void;

  addTextToCurrentSpread: (text: TextElement) => void;
  updateTextInCurrentSpread: (id: string, attrs: Partial<TextElement>) => void;
  removeTextFromCurrentSpread: (id: string) => void;

  setSelectedId: (id: string | null) => void;
  removeSelected: () => void;
  duplicateSelected: () => void;
  nudgeSelected: (dx: number, dy: number) => void;

  addToLibrary: (photos: LibraryPhoto[]) => void;
  removeFromLibrary: (id: string) => void;

  setSnapDrag: (v: boolean) => void;
  setSnapResize: (v: boolean) => void;
  setShowSafeMargin: (v: boolean) => void;

  loadProject: (data: {
    spreads: Spread[];
    library: LibraryPhoto[];
    currentSpreadIndex?: number;
  }) => void;
  resetProject: () => Promise<void>;
}

// okładka przednia (str. 1) + 7 rozkładówek (str. 2-15) + okładka tylna (str. 16)
export const createInitialSpreads = (): Spread[] => {
  const spreads: Spread[] = [];

  spreads.push({ id: crypto.randomUUID(), leftPageNumber: 1, photos: [], texts: [] });

  for (let page = 2; page <= 14; page += 2) {
    spreads.push({
      id: crypto.randomUUID(),
      leftPageNumber: page,
      rightPageNumber: page + 1,
      photos: [],
      texts: [],
    });
  }

  spreads.push({ id: crypto.randomUUID(), leftPageNumber: 16, photos: [], texts: [] });

  return spreads;
};

// Kolejne zmiany z tym samym kluczem w krótkim odstępie (pisanie tekstu, strzałki, suwak)
// zapisują się w historii jako jeden krok undo.
const COALESCE_MS = 800;
let activeKey: string | null = null;
let lastKey: string | null = null;
let lastAt = 0;

function withKey<T>(key: string, fn: () => T): T {
  activeKey = key;
  try {
    return fn();
  } finally {
    activeKey = null;
  }
}

const OFFSET_ON_DUPLICATE = 24;

export const useProjectStore = create<ProjectState>()(
  persist(
    temporal(
      (set, get) => {
        const editCurrent = (fn: (spread: Spread) => Spread) =>
          set((state) => {
            const spreads = [...state.spreads];
            const spread = spreads[state.currentSpreadIndex];
            if (!spread) return state;
            spreads[state.currentSpreadIndex] = fn(spread);
            return { spreads };
          });

        return {
          spreads: createInitialSpreads(),
          currentSpreadIndex: 0,
          selectedId: null,
          library: [],
          snapDrag: true,
          snapResize: true,
          showSafeMargin: true,

          setCurrentSpreadIndex: (index) => set({ currentSpreadIndex: index, selectedId: null }),

          // nowa rozkładówka wchodzi PRZED tylną okładką
          addSpread: () =>
            set((state) => {
              const spreads = [...state.spreads];
              const backCoverIndex = spreads.length - 1;
              const backCover = spreads[backCoverIndex];

              const newSpread: Spread = {
                id: crypto.randomUUID(),
                leftPageNumber: backCover.leftPageNumber,
                rightPageNumber: backCover.leftPageNumber + 1,
                photos: [],
                texts: [],
              };

              spreads[backCoverIndex] = { ...backCover, leftPageNumber: backCover.leftPageNumber + 2 };
              spreads.splice(backCoverIndex, 0, newSpread);

              return { spreads };
            }),

          removeSpread: (index) =>
            set((state) => {
              if (index === 0 || index === state.spreads.length - 1) return state;

              const spreads = state.spreads.filter((_, i) => i !== index);
              for (let i = index; i < spreads.length; i++) {
                const spread = spreads[i];
                const isLast = i === spreads.length - 1;
                spreads[i] = isLast
                  ? { ...spread, leftPageNumber: spread.leftPageNumber - 2, rightPageNumber: undefined }
                  : {
                      ...spread,
                      leftPageNumber: spread.leftPageNumber - 2,
                      rightPageNumber: spread.rightPageNumber ? spread.rightPageNumber - 2 : undefined,
                    };
              }

              return {
                spreads,
                selectedId: null,
                currentSpreadIndex: Math.min(state.currentSpreadIndex, spreads.length - 1),
              };
            }),

          addPhotoToCurrentSpread: (photo) =>
            editCurrent((s) => ({ ...s, photos: [...s.photos, photo] })),

          updatePhotoInCurrentSpread: (id, attrs) =>
            editCurrent((s) => ({
              ...s,
              photos: s.photos.map((p) => (p.id === id ? { ...p, ...attrs } : p)),
            })),

          removePhotoFromCurrentSpread: (id) =>
            editCurrent((s) => ({ ...s, photos: s.photos.filter((p) => p.id !== id) })),

          addTextToCurrentSpread: (text) =>
            editCurrent((s) => ({ ...s, texts: [...s.texts, text] })),

          updateTextInCurrentSpread: (id, attrs) =>
            withKey(`text:${id}`, () =>
              editCurrent((s) => ({
                ...s,
                texts: s.texts.map((t) => (t.id === id ? { ...t, ...attrs } : t)),
              }))
            ),

          removeTextFromCurrentSpread: (id) =>
            editCurrent((s) => ({ ...s, texts: s.texts.filter((t) => t.id !== id) })),

          setSelectedId: (id) => set({ selectedId: id }),

          removeSelected: () => {
            const { selectedId } = get();
            if (!selectedId) return;
            editCurrent((s) => ({
              ...s,
              photos: s.photos.filter((p) => p.id !== selectedId),
              texts: s.texts.filter((t) => t.id !== selectedId),
            }));
            set({ selectedId: null });
          },

          duplicateSelected: () => {
            const { selectedId, spreads, currentSpreadIndex } = get();
            const spread = spreads[currentSpreadIndex];
            if (!selectedId || !spread) return;

            const id = crypto.randomUUID();
            const photo = spread.photos.find((p) => p.id === selectedId);
            const text = spread.texts.find((t) => t.id === selectedId);

            if (photo) {
              editCurrent((s) => ({
                ...s,
                photos: [
                  ...s.photos,
                  { ...photo, id, x: photo.x + OFFSET_ON_DUPLICATE, y: photo.y + OFFSET_ON_DUPLICATE },
                ],
              }));
            } else if (text) {
              editCurrent((s) => ({
                ...s,
                texts: [
                  ...s.texts,
                  { ...text, id, x: text.x + OFFSET_ON_DUPLICATE, y: text.y + OFFSET_ON_DUPLICATE },
                ],
              }));
            } else {
              return;
            }
            set({ selectedId: id });
          },

          nudgeSelected: (dx, dy) => {
            const { selectedId } = get();
            if (!selectedId) return;
            withKey(`nudge:${selectedId}`, () =>
              editCurrent((s) => ({
                ...s,
                photos: s.photos.map((p) =>
                  p.id === selectedId ? { ...p, x: p.x + dx, y: p.y + dy } : p
                ),
                texts: s.texts.map((t) =>
                  t.id === selectedId ? { ...t, x: t.x + dx, y: t.y + dy } : t
                ),
              }))
            );
          },

          addToLibrary: (photos) => set((state) => ({ library: [...state.library, ...photos] })),
          removeFromLibrary: (id) =>
            set((state) => ({ library: state.library.filter((p) => p.id !== id) })),

          setSnapDrag: (v) => set({ snapDrag: v }),
          setSnapResize: (v) => set({ snapResize: v }),
          setShowSafeMargin: (v) => set({ showSafeMargin: v }),

          loadProject: ({ spreads, library, currentSpreadIndex = 0 }) =>
            set({
              spreads,
              library,
              currentSpreadIndex: Math.min(Math.max(currentSpreadIndex, 0), spreads.length - 1),
              selectedId: null,
            }),

          resetProject: async () => {
            await clearBlobs();
            set({
              spreads: createInitialSpreads(),
              currentSpreadIndex: 0,
              selectedId: null,
              library: [],
            });
          },
        };
      },
      {
        // w historii trzymamy tylko układ stron; biblioteka i ustawienia widoku są poza undo
        partialize: (state) => ({ spreads: state.spreads }),
        equality: (a, b) => a.spreads === b.spreads,
        limit: 100,
        handleSet: (handleSet) => (...args) => {
          const now = Date.now();
          const key = activeKey;
          const merge = key !== null && key === lastKey && now - lastAt < COALESCE_MS;
          lastKey = key;
          lastAt = now;
          if (merge) return;
          // typy zundo opisują handleSet jak setState (1-2 argumenty), a dostaje 4 – stąd rzutowanie
          (handleSet as unknown as (...a: unknown[]) => void)(...args);
        },
      }
    ),
    {
      name: "foldthezine-project",
      version: 2,
      storage: createJSONStorage(() => localStorage),
      // wczytanie robi ręcznie ProjectGate (po stronie klienta, razem z odtworzeniem zdjęć)
      skipHydration: true,
      partialize: (state) => ({
        spreads: state.spreads,
        currentSpreadIndex: state.currentSpreadIndex,
        library: state.library,
        snapDrag: state.snapDrag,
        snapResize: state.snapResize,
        showSafeMargin: state.showSafeMargin,
      }),
      // v1 -> v2: dochodzą teksty, rozmiar oryginału zdjęcia i ustawienia widoku
      migrate: (persisted, version) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const state = (persisted ?? {}) as any;
        if (version < 2) {
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const lib = new Map<string, any>((state.library ?? []).map((p: any) => [p.id, p]));
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          state.spreads = (state.spreads ?? []).map((sp: any) => ({
            ...sp,
            texts: sp.texts ?? [],
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            photos: (sp.photos ?? []).map((p: any) => ({
              naturalWidth: lib.get(p.libraryId)?.naturalWidth ?? 0,
              naturalHeight: lib.get(p.libraryId)?.naturalHeight ?? 0,
              ...p,
            })),
          }));
        }
        return state;
      },
    }
  )
);
