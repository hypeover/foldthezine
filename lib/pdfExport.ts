import {
  PDFDocument,
  PDFPage,
  PDFImage,
  degrees,
  pushGraphicsState,
  popGraphicsState,
  moveTo,
  lineTo,
  closePath,
  clip,
  endPath,
} from "pdf-lib";
import { Spread, PhotoElement } from "./types";
import { PAGE_WIDTH, PAGE_HEIGHT } from "./constants";
import { cropOf } from "./crop";
import { renderTextBitmap } from "./textRender";
import {
  calculateImposition,
  getElementsForPrintPage,
  getPaddingNeeded,
  getTotalPageCount,
} from "./imposition";

// przepuszcza zdjęcie przez canvas: prostuje EXIF orientation (pdf-lib go ignoruje) i wycina kadr
async function prepareImageBytes(photo: PhotoElement): Promise<ArrayBuffer> {
  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error(`Nie udało się wczytać obrazka: ${photo.src}`));
    el.src = photo.src;
  });

  const c = cropOf(photo);
  const sx = Math.round(c.x * img.naturalWidth);
  const sy = Math.round(c.y * img.naturalHeight);
  const sw = Math.max(1, Math.round(c.width * img.naturalWidth));
  const sh = Math.max(1, Math.round(c.height * img.naturalHeight));

  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const blob: Blob = await new Promise((resolve) =>
    canvas.toBlob((b) => resolve(b!), "image/jpeg", 0.92)
  );

  return blob.arrayBuffer();
}

function clipToRect(page: PDFPage, x: number, y: number, width: number, height: number) {
  page.pushOperators(
    pushGraphicsState(),
    moveTo(x, y),
    lineTo(x + width, y),
    lineTo(x + width, y + height),
    lineTo(x, y + height),
    closePath(),
    clip(),
    endPath()
  );
}

function unclip(page: PDFPage) {
  page.pushOperators(popGraphicsState());
}

async function drawLogicalPage(
  pdfDoc: PDFDocument,
  page: PDFPage,
  spreads: Spread[],
  pageNumber: number | null,
  offsetXOnSheet: number,
  imageCache: Map<string, PDFImage>
) {
  if (pageNumber === null) return; // pusta strona (dopełnienie)

  const { photos, texts, offsetX: cropOffsetX } = getElementsForPrintPage(
    spreads,
    pageNumber,
    PAGE_WIDTH
  );

  clipToRect(page, offsetXOnSheet, 0, PAGE_WIDTH, PAGE_HEIGHT);

  // obrót wokół lewego górnego rogu (jak w Konva), zgodnie z ruchem wskazówek zegara
  const drawBox = (
    img: PDFImage,
    x: number,
    y: number,
    width: number,
    height: number,
    rotation: number
  ) => {
    const theta = (rotation * Math.PI) / 180;
    const pivotX = offsetXOnSheet + x;
    const pivotY = PAGE_HEIGHT - y;

    page.drawImage(img, {
      x: pivotX - height * Math.sin(theta),
      y: pivotY - height * Math.cos(theta),
      width,
      height,
      rotate: degrees(-rotation),
    });
  };

  for (const photo of photos) {
    const localX = photo.x - cropOffsetX;
    if (localX + photo.width < 0 || localX > PAGE_WIDTH) continue;

    const cacheKey = `${photo.src}|${JSON.stringify(photo.crop ?? null)}`;
    let img = imageCache.get(cacheKey);
    if (!img) {
      img = await pdfDoc.embedJpg(await prepareImageBytes(photo));
      imageCache.set(cacheKey, img);
    }

    drawBox(img, localX, photo.y, photo.width, photo.height, photo.rotation);
  }

  for (const text of texts) {
    const localX = text.x - cropOffsetX;
    if (localX + text.width < 0 || localX > PAGE_WIDTH) continue;
    if (!text.text.trim()) continue;

    const bmp = await renderTextBitmap(text, 3);
    const cacheKey = `text|${text.id}|${bmp.canvas.width}|${text.text}|${text.fontKey}|${text.fontSize}|${text.color}|${text.align}|${text.bold}|${text.italic}|${text.lineHeight}|${text.width}`;
    let img = imageCache.get(cacheKey);
    if (!img) {
      const blob: Blob = await new Promise((resolve) =>
        bmp.canvas.toBlob((b) => resolve(b!), "image/png")
      );
      img = await pdfDoc.embedPng(await blob.arrayBuffer());
      imageCache.set(cacheKey, img);
    }

    drawBox(img, localX, text.y, bmp.width, bmp.height, text.rotation);
  }

  unclip(page);
}

export async function exportZineToPdf(
  spreads: Spread[]
): Promise<{ blob: Blob; padding: number }> {
  const totalPages = getTotalPageCount(spreads);
  const padding = getPaddingNeeded(totalPages);
  const paddedTotalPages = totalPages + padding;

  // strony dopełniające wchodzą przed tylną okładką, tylna okładka zawsze jest ostatnią stroną
  const resolvePage = (printPage: number): number | null => {
    if (padding === 0) return printPage;
    if (printPage === paddedTotalPages) return totalPages;
    if (printPage >= totalPages) return null;
    return printPage;
  };

  const sheets = calculateImposition(paddedTotalPages);
  const SHEET_WIDTH = PAGE_WIDTH * 2;

  const pdfDoc = await PDFDocument.create();
  const imageCache = new Map<string, PDFImage>();

  for (const sheet of sheets) {
    const frontPage = pdfDoc.addPage([SHEET_WIDTH, PAGE_HEIGHT]);
    await drawLogicalPage(pdfDoc, frontPage, spreads, resolvePage(sheet.front.leftPageNumber), 0, imageCache);
    await drawLogicalPage(pdfDoc, frontPage, spreads, resolvePage(sheet.front.rightPageNumber), PAGE_WIDTH, imageCache);

    const backPage = pdfDoc.addPage([SHEET_WIDTH, PAGE_HEIGHT]);
    await drawLogicalPage(pdfDoc, backPage, spreads, resolvePage(sheet.back.leftPageNumber), 0, imageCache);
    await drawLogicalPage(pdfDoc, backPage, spreads, resolvePage(sheet.back.rightPageNumber), PAGE_WIDTH, imageCache);
  }

  const pdfBytes = await pdfDoc.save();
  return { blob: new Blob([new Uint8Array(pdfBytes)], { type: "application/pdf" }), padding };
}
