import { LibraryPhoto } from "./types";
import { saveBlob } from "./db";
import { useProjectStore } from "./store";

function loadImageDimensions(src: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error("Nie udało się wczytać zdjęcia"));
    img.src = src;
  });
}

/**
 * Zapisuje oryginały w IndexedDB, dodaje wpisy do biblioteki w store
 * i zwraca dodane zdjęcia (żeby można je było od razu położyć na stronie).
 */
export async function importFiles(files: FileList | File[]): Promise<LibraryPhoto[]> {
  const imageFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));

  const photos: LibraryPhoto[] = await Promise.all(
    imageFiles.map(async (file) => {
      const id = crypto.randomUUID();
      await saveBlob(id, file);

      const src = URL.createObjectURL(file);
      const { width, height } = await loadImageDimensions(src);

      return { id, src, name: file.name, naturalWidth: width, naturalHeight: height };
    })
  );

  if (photos.length > 0) useProjectStore.getState().addToLibrary(photos);
  return photos;
}
