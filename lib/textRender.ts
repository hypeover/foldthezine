import Konva from "konva";
import { TextElement } from "./types";
import { ensureFontLoaded, getFont, konvaFontStyle } from "./fonts";

export interface TextBitmap {
  canvas: HTMLCanvasElement;
  width: number; // w jednostkach strony (nie pikselach bitmapy)
  height: number;
}

const cache = new Map<string, TextBitmap>();

const keyOf = (t: TextElement, pixelRatio: number) =>
  JSON.stringify([
    t.text, t.width, t.fontKey, t.fontSize, t.color, t.align, t.bold, t.italic, t.lineHeight, pixelRatio,
  ]);

/**
 * Rysuje tekst tak samo jak edytor (ta sama Konva.Text), ale do osobnej bitmapy z przezroczystością.
 * Dzięki temu podgląd i PDF wyglądają identycznie jak na ekranie, z dowolną czcionką.
 */
export async function renderTextBitmap(t: TextElement, pixelRatio = 3): Promise<TextBitmap> {
  const key = keyOf(t, pixelRatio);
  const hit = cache.get(key);
  if (hit) return hit;

  await ensureFontLoaded(t.fontKey, t.bold, t.italic, t.text);

  const node = new Konva.Text({
    text: t.text,
    width: t.width,
    fontFamily: getFont(t.fontKey).family,
    fontSize: t.fontSize,
    fontStyle: konvaFontStyle(t.bold, t.italic),
    fill: t.color,
    align: t.align,
    lineHeight: t.lineHeight,
  });

  const height = Math.max(1, node.height());
  const canvas = node.toCanvas({
    pixelRatio,
    x: 0,
    y: 0,
    width: t.width,
    height,
  }) as HTMLCanvasElement;
  node.destroy();

  const bitmap = { canvas, width: t.width, height };
  if (cache.size > 200) cache.clear();
  cache.set(key, bitmap);
  return bitmap;
}
