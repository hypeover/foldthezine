import { useProjectStore } from "./store";
import { loadBlob, listBlobIds, deleteBlob } from "./db";
import { clearHistory } from "./history";

/**
 * Wczytuje układ z localStorage, odtwarza zdjęcia z IndexedDB (nowe blob URL-e)
 * i usuwa z IndexedDB bloby, do których nic już się nie odwołuje.
 */
export async function restoreProject(): Promise<void> {
  await useProjectStore.persist.rehydrate();

  const { library, spreads } = useProjectStore.getState();

  const ids = new Set<string>(library.map((p) => p.id));
  spreads.forEach((s) => s.photos.forEach((p) => ids.add(p.libraryId)));

  const urls = new Map<string, string>();
  await Promise.all(
    [...ids].map(async (id) => {
      const blob = await loadBlob(id);
      if (blob) urls.set(id, URL.createObjectURL(blob));
    })
  );

  // zdjęcia, których bloba już nie ma, wypadają z projektu
  useProjectStore.setState({
    library: library
      .filter((p) => urls.has(p.id))
      .map((p) => ({ ...p, src: urls.get(p.id)! })),
    spreads: spreads.map((s) => ({
      ...s,
      texts: s.texts ?? [],
      photos: s.photos
        .filter((p) => urls.has(p.libraryId))
        .map((p) => ({ ...p, src: urls.get(p.libraryId)! })),
    })),
  });

  // wczytanie projektu nie jest akcją użytkownika, więc nie ma być czymś do cofnięcia
  clearHistory();

  for (const id of await listBlobIds()) {
    if (!ids.has(id)) await deleteBlob(id);
  }
}
