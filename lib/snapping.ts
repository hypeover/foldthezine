export interface Guide {
  lineGuide: number;
  offset: number;
  orientation: "V" | "H";
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface ResizeBox {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
}

export interface PageBounds {
  width: number;
  height: number;
  verticalGuides: number[];
  horizontalGuides?: number[]; // dodatkowe linie poziome (np. margines bezpieczny)
}

const DEFAULT_THRESHOLD = 6;

function getStops(otherBoxes: Box[], pageBounds: PageBounds) {
  const vertical = new Set<number>([0, pageBounds.width]);
  const horizontal = new Set<number>([0, pageBounds.height / 2, pageBounds.height]);

  pageBounds.verticalGuides.forEach((v) => vertical.add(v));
  pageBounds.horizontalGuides?.forEach((h) => horizontal.add(h));

  otherBoxes.forEach((box) => {
    vertical.add(box.x);
    vertical.add(box.x + box.width / 2);
    vertical.add(box.x + box.width);

    horizontal.add(box.y);
    horizontal.add(box.y + box.height / 2);
    horizontal.add(box.y + box.height);
  });

  return { vertical: Array.from(vertical), horizontal: Array.from(horizontal) };
}

function getEdges(box: Box) {
  return {
    vertical: [
      { guide: box.x, offset: 0 },
      { guide: box.x + box.width / 2, offset: box.width / 2 },
      { guide: box.x + box.width, offset: box.width },
    ],
    horizontal: [
      { guide: box.y, offset: 0 },
      { guide: box.y + box.height / 2, offset: box.height / 2 },
      { guide: box.y + box.height, offset: box.height },
    ],
  };
}

/** Przyciąganie podczas przeciągania całego zdjęcia. threshold w jednostkach strony. */
export function getSnapGuides(
  box: Box,
  otherBoxes: Box[],
  pageBounds: PageBounds,
  threshold = DEFAULT_THRESHOLD
): { guides: Guide[]; snappedX: number | null; snappedY: number | null } {
  const stops = getStops(otherBoxes, pageBounds);
  const edges = getEdges(box);

  let bestV: (Guide & { diff: number }) | null = null;
  let bestH: (Guide & { diff: number }) | null = null;

  for (const lineGuide of stops.vertical) {
    for (const edge of edges.vertical) {
      const diff = Math.abs(lineGuide - edge.guide);
      if (diff < threshold && (!bestV || diff < bestV.diff)) {
        bestV = { lineGuide, offset: edge.offset, orientation: "V", diff };
      }
    }
  }

  for (const lineGuide of stops.horizontal) {
    for (const edge of edges.horizontal) {
      const diff = Math.abs(lineGuide - edge.guide);
      if (diff < threshold && (!bestH || diff < bestH.diff)) {
        bestH = { lineGuide, offset: edge.offset, orientation: "H", diff };
      }
    }
  }

  const guides: Guide[] = [];
  if (bestV) guides.push({ lineGuide: bestV.lineGuide, offset: bestV.offset, orientation: "V" });
  if (bestH) guides.push({ lineGuide: bestH.lineGuide, offset: bestH.offset, orientation: "H" });

  return {
    guides,
    snappedX: bestV ? bestV.lineGuide - bestV.offset : null,
    snappedY: bestH ? bestH.lineGuide - bestH.offset : null,
  };
}

function closest(target: number, candidates: number[], threshold: number) {
  let best: { line: number; diff: number } | null = null;
  for (const line of candidates) {
    const diff = Math.abs(line - target);
    if (diff < threshold && (!best || diff < best.diff)) best = { line, diff };
  }
  return best;
}

/**
 * Przyciąganie podczas zmiany rozmiaru. Wszystkie boxy w jednostkach strony.
 * anchor = nazwa uchwytu Transformera ("bottom-right", "middle-left", ...).
 * Przyciągana jest tylko krawędź, którą użytkownik rusza; przeciwna zostaje na miejscu.
 * Przy uchwycie narożnym z zachowanymi proporcjami drugi wymiar jest dopasowywany do proporcji.
 */
export function getResizeSnap(
  oldBox: ResizeBox,
  newBox: ResizeBox,
  anchor: string | null,
  otherBoxes: Box[],
  pageBounds: PageBounds,
  threshold = DEFAULT_THRESHOLD
): { box: ResizeBox; guides: Guide[] } {
  const passthrough = { box: newBox, guides: [] as Guide[] };

  if (!anchor || Math.abs(newBox.rotation) > 0.01) return passthrough;

  const movesLeft = anchor.includes("left");
  const movesRight = anchor.includes("right");
  const movesTop = anchor.includes("top");
  const movesBottom = anchor.includes("bottom");
  if (!movesLeft && !movesRight && !movesTop && !movesBottom) return passthrough;

  const stops = getStops(otherBoxes, pageBounds);

  let left = newBox.x;
  let right = newBox.x + newBox.width;
  let top = newBox.y;
  let bottom = newBox.y + newBox.height;

  const hitX = movesLeft
    ? closest(left, stops.vertical, threshold)
    : movesRight
      ? closest(right, stops.vertical, threshold)
      : null;
  const hitY = movesTop
    ? closest(top, stops.horizontal, threshold)
    : movesBottom
      ? closest(bottom, stops.horizontal, threshold)
      : null;

  if (!hitX && !hitY) return passthrough;

  const guides: Guide[] = [];
  const isCorner = (movesLeft || movesRight) && (movesTop || movesBottom);
  const keepsRatio =
    Math.abs(newBox.width / newBox.height - oldBox.width / oldBox.height) < 0.001;
  const ratio = newBox.width / newBox.height;

  if (isCorner && keepsRatio) {
    // przyciągamy bliższą linię, a drugi wymiar wyliczamy z proporcji
    if (hitX && (!hitY || hitX.diff <= hitY.diff)) {
      if (movesLeft) left = hitX.line;
      else right = hitX.line;
      const height = (right - left) / ratio;
      if (movesTop) top = bottom - height;
      else bottom = top + height;
      guides.push({ lineGuide: hitX.line, offset: 0, orientation: "V" });
    } else if (hitY) {
      if (movesTop) top = hitY.line;
      else bottom = hitY.line;
      const width = (bottom - top) * ratio;
      if (movesLeft) left = right - width;
      else right = left + width;
      guides.push({ lineGuide: hitY.line, offset: 0, orientation: "H" });
    }
  } else {
    if (hitX) {
      if (movesLeft) left = hitX.line;
      else right = hitX.line;
      guides.push({ lineGuide: hitX.line, offset: 0, orientation: "V" });
    }
    if (hitY) {
      if (movesTop) top = hitY.line;
      else bottom = hitY.line;
      guides.push({ lineGuide: hitY.line, offset: 0, orientation: "H" });
    }
  }

  const width = right - left;
  const height = bottom - top;
  if (width < 20 || height < 20) return passthrough;

  return { box: { x: left, y: top, width, height, rotation: newBox.rotation }, guides };
}
