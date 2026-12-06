import { PhotoElement, Spread, TextElement } from "./types";
import { getElementsForPrintPage, getTotalPageCount } from "./imposition";
import { PAGE_WIDTH, PAGE_HEIGHT } from "./constants";
import { cropOf } from "./crop";
import { renderTextBitmap } from "./textRender";

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = imageCache.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new window.Image();
      img.onload = () => resolve(img);
      img.onerror = () => {
        imageCache.delete(src);
        reject(new Error(`Nie udało się wczytać obrazka: ${src}`));
      };
      img.src = src;
    });
    imageCache.set(src, p);
  }
  return p;
}

/**
 * Rysuje zdjęcia i teksty. offsetX = przesunięcie strony w rozkładówce, scale = skala wyjścia.
 * Wspólne dla podglądu stron i miniatur rozkładówek.
 */
export async function drawElements(
  ctx: CanvasRenderingContext2D,
  photos: PhotoElement[],
  texts: TextElement[],
  offsetX: number,
  scale: number,
  visibleWidth: number
) {
  for (const photo of photos) {
    const localX = photo.x - offsetX;
    if (localX + photo.width < 0 || localX > visibleWidth) continue;

    const img = await loadImage(photo.src);
    const c = cropOf(photo);

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(localX, photo.y);
    ctx.rotate((photo.rotation * Math.PI) / 180);
    ctx.drawImage(
      img,
      c.x * img.naturalWidth,
      c.y * img.naturalHeight,
      c.width * img.naturalWidth,
      c.height * img.naturalHeight,
      0,
      0,
      photo.width,
      photo.height
    );
    ctx.restore();
  }

  for (const text of texts) {
    const localX = text.x - offsetX;
    if (localX + text.width < 0 || localX > visibleWidth) continue;
    if (!text.text.trim()) continue;

    const bmp = await renderTextBitmap(text, Math.max(1, Math.ceil(scale * 2)));

    ctx.save();
    ctx.scale(scale, scale);
    ctx.translate(localX, text.y);
    ctx.rotate((text.rotation * Math.PI) / 180);
    ctx.drawImage(bmp.canvas, 0, 0, bmp.width, bmp.height);
    ctx.restore();
  }
}

export async function renderPageToDataUrl(spreads: Spread[], pageNumber: number): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = PAGE_WIDTH;
  canvas.height = PAGE_HEIGHT;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, PAGE_WIDTH, PAGE_HEIGHT);

  const { photos, texts, offsetX } = getElementsForPrintPage(spreads, pageNumber, PAGE_WIDTH);
  await drawElements(ctx, photos, texts, offsetX, 1, PAGE_WIDTH);

  return canvas.toDataURL("image/jpeg", 0.85);
}

export async function renderAllPages(
  spreads: Spread[],
  onProgress?: (done: number, total: number) => void
): Promise<string[]> {
  const totalPages = getTotalPageCount(spreads);
  const pages: string[] = [];

  for (let i = 1; i <= totalPages; i++) {
    pages.push(await renderPageToDataUrl(spreads, i));
    onProgress?.(i, totalPages);
  }

  return pages;
}

/** Miniatura całej rozkładówki (okładka = jedna strona, reszta = dwie). */
export async function renderSpreadThumbnail(spread: Spread, scale = 0.12): Promise<string> {
  const pages = spread.rightPageNumber === undefined ? 1 : 2;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(PAGE_WIDTH * pages * scale);
  canvas.height = Math.round(PAGE_HEIGHT * scale);
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  await drawElements(ctx, spread.photos, spread.texts ?? [], 0, scale, PAGE_WIDTH * pages);

  return canvas.toDataURL("image/jpeg", 0.7);
}
