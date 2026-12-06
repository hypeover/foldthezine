import { Spread, PhotoElement, TextElement } from "./types";

export interface PrintPage {
  leftPageNumber: number;
  rightPageNumber: number;
}

export interface PrintSheet {
  sheetIndex: number;
  front: PrintPage;
  back: PrintPage;
}

export function getPaddingNeeded(totalPages: number): number {
  const remainder = totalPages % 4;
  return remainder === 0 ? 0 : 4 - remainder;
}

export function getTotalPageCount(spreads: Spread[]): number {
  let max = 0;
  for (const spread of spreads) {
    max = Math.max(max, spread.leftPageNumber, spread.rightPageNumber ?? 0);
  }
  return max;
}

export function calculateImposition(totalPages: number): PrintSheet[] {
  if (totalPages % 4 !== 0) {
    throw new Error(`Liczba stron musi być wielokrotnością 4. Otrzymano: ${totalPages}`);
  }

  const sheetsCount = totalPages / 4;
  const sheets: PrintSheet[] = [];

  for (let i = 1; i <= sheetsCount; i++) {
    sheets.push({
      sheetIndex: i,
      front: { leftPageNumber: totalPages - 2 * i + 2, rightPageNumber: 2 * i - 1 },
      back: { leftPageNumber: 2 * i, rightPageNumber: totalPages - 2 * i + 1 },
    });
  }

  return sheets;
}

export function getElementsForPrintPage(
  spreads: Spread[],
  pageNumber: number,
  spreadPageWidth: number
): { photos: PhotoElement[]; texts: TextElement[]; offsetX: number } {
  const spread = spreads.find(
    (s) => s.leftPageNumber === pageNumber || s.rightPageNumber === pageNumber
  );

  if (!spread) return { photos: [], texts: [], offsetX: 0 };

  const isLeftPage = spread.leftPageNumber === pageNumber;
  const offsetX = isLeftPage ? 0 : spreadPageWidth;

  return { photos: spread.photos, texts: spread.texts ?? [], offsetX };
}
