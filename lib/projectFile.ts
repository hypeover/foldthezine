import JSZip from "jszip";
import { LibraryPhoto, Spread } from "./types";
import { useProjectStore } from "./store";
import { clearBlobs, loadBlob, saveBlob } from "./db";
import { clearHistory } from "./history";

const FORMAT = "foldthezine";
const VERSION = 1;

interface ProjectFileJson {
  format: string;
  version: number;
  currentSpreadIndex: number;
  spreads: Spread[];
  library: { id: string; name: string; naturalWidth: number; naturalHeight: number; type: string }[];
}

/** Cały projekt (układ + oryginały zdjęć) w jednym pliku .foldthezine (zwykły zip). */
export async function exportProjectFile(): Promise<Blob> {
  const { spreads, library, currentSpreadIndex } = useProjectStore.getState();

  const zip = new JSZip();
  const libMeta: ProjectFileJson["library"] = [];

  for (const photo of library) {
    const blob = await loadBlob(photo.id);
    if (!blob) continue;
    zip.file(`images/${photo.id}`, blob);
    libMeta.push({
      id: photo.id,
      name: photo.name,
      naturalWidth: photo.naturalWidth,
      naturalHeight: photo.naturalHeight,
      type: blob.type || "image/jpeg",
    });
  }

  const json: ProjectFileJson = {
    format: FORMAT,
    version: VERSION,
    currentSpreadIndex,
    // blob URL-e nie mają sensu poza tą sesją, więc src zostaje puste
    spreads: spreads.map((s) => ({
      ...s,
      photos: s.photos.map((p) => ({ ...p, src: "" })),
    })),
    library: libMeta,
  };

  zip.file("project.json", JSON.stringify(json));
  return zip.generateAsync({ type: "blob", compression: "STORE" });
}

/** Wczytuje plik projektu i zastępuje aktualny projekt. Rzuca błąd z czytelnym komunikatem. */
export async function importProjectFile(file: Blob): Promise<void> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(await file.arrayBuffer());
  } catch {
    throw new Error("To nie jest plik projektu FoldTheZine");
  }

  const jsonFile = zip.file("project.json");
  if (!jsonFile) throw new Error("To nie jest plik projektu FoldTheZine");

  const json = JSON.parse(await jsonFile.async("string")) as ProjectFileJson;
  if (json.format !== FORMAT || !Array.isArray(json.spreads) || !Array.isArray(json.library)) {
    throw new Error("To nie jest plik projektu FoldTheZine");
  }
  if (json.version > VERSION) {
    throw new Error("Projekt zapisano nowszą wersją aplikacji");
  }

  // najpierw odczyt wszystkiego, dopiero potem podmiana (błąd w połowie nie zniszczy projektu)
  const loaded = new Map<string, Blob>();
  for (const meta of json.library) {
    const entry = zip.file(`images/${meta.id}`);
    if (!entry) continue;
    const data = await entry.async("arraybuffer");
    loaded.set(meta.id, new Blob([data], { type: meta.type }));
  }

  await clearBlobs();
  const urls = new Map<string, string>();
  for (const [id, blob] of loaded) {
    await saveBlob(id, blob);
    urls.set(id, URL.createObjectURL(blob));
  }

  const library: LibraryPhoto[] = json.library
    .filter((m) => urls.has(m.id))
    .map((m) => ({
      id: m.id,
      name: m.name,
      naturalWidth: m.naturalWidth,
      naturalHeight: m.naturalHeight,
      src: urls.get(m.id)!,
    }));

  const spreads: Spread[] = json.spreads.map((s) => ({
    ...s,
    texts: s.texts ?? [],
    photos: s.photos
      .filter((p) => urls.has(p.libraryId))
      .map((p) => ({ ...p, src: urls.get(p.libraryId)! })),
  }));

  useProjectStore.getState().loadProject({
    spreads,
    library,
    currentSpreadIndex: json.currentSpreadIndex,
  });
  clearHistory();
}
