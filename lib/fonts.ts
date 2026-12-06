// Czcionki self-hosted (@fontsource). latin-ext = polskie znaki.
import "@fontsource/inter/latin-400.css";
import "@fontsource/inter/latin-400-italic.css";
import "@fontsource/inter/latin-700.css";
import "@fontsource/inter/latin-700-italic.css";
import "@fontsource/inter/latin-ext-400.css";
import "@fontsource/inter/latin-ext-400-italic.css";
import "@fontsource/inter/latin-ext-700.css";
import "@fontsource/inter/latin-ext-700-italic.css";
import "@fontsource/playfair-display/latin-400.css";
import "@fontsource/playfair-display/latin-400-italic.css";
import "@fontsource/playfair-display/latin-700.css";
import "@fontsource/playfair-display/latin-700-italic.css";
import "@fontsource/playfair-display/latin-ext-400.css";
import "@fontsource/playfair-display/latin-ext-400-italic.css";
import "@fontsource/playfair-display/latin-ext-700.css";
import "@fontsource/playfair-display/latin-ext-700-italic.css";
import "@fontsource/lora/latin-400.css";
import "@fontsource/lora/latin-400-italic.css";
import "@fontsource/lora/latin-700.css";
import "@fontsource/lora/latin-700-italic.css";
import "@fontsource/lora/latin-ext-400.css";
import "@fontsource/lora/latin-ext-400-italic.css";
import "@fontsource/lora/latin-ext-700.css";
import "@fontsource/lora/latin-ext-700-italic.css";
import "@fontsource/dm-serif-display/latin-400.css";
import "@fontsource/dm-serif-display/latin-400-italic.css";
import "@fontsource/dm-serif-display/latin-ext-400.css";
import "@fontsource/dm-serif-display/latin-ext-400-italic.css";
import "@fontsource/bebas-neue/latin-400.css";
import "@fontsource/bebas-neue/latin-ext-400.css";
import "@fontsource/anton/latin-400.css";
import "@fontsource/anton/latin-ext-400.css";
import "@fontsource/archivo-black/latin-400.css";
import "@fontsource/archivo-black/latin-ext-400.css";
import "@fontsource/special-elite/latin-400.css";
import "@fontsource/special-elite/latin-ext-400.css";
import "@fontsource/courier-prime/latin-400.css";
import "@fontsource/courier-prime/latin-400-italic.css";
import "@fontsource/courier-prime/latin-700.css";
import "@fontsource/courier-prime/latin-700-italic.css";
import "@fontsource/courier-prime/latin-ext-400.css";
import "@fontsource/courier-prime/latin-ext-400-italic.css";
import "@fontsource/courier-prime/latin-ext-700.css";
import "@fontsource/courier-prime/latin-ext-700-italic.css";
import "@fontsource/space-mono/latin-400.css";
import "@fontsource/space-mono/latin-400-italic.css";
import "@fontsource/space-mono/latin-700.css";
import "@fontsource/space-mono/latin-700-italic.css";
import "@fontsource/space-mono/latin-ext-400.css";
import "@fontsource/space-mono/latin-ext-400-italic.css";
import "@fontsource/space-mono/latin-ext-700.css";
import "@fontsource/space-mono/latin-ext-700-italic.css";
import "@fontsource/caveat/latin-400.css";
import "@fontsource/caveat/latin-700.css";
import "@fontsource/caveat/latin-ext-400.css";
import "@fontsource/caveat/latin-ext-700.css";

export interface FontDef {
  key: string;
  label: string;
  family: string;
  hasBold: boolean; // brak = przeglądarka dorysuje pogrubienie
  hasItalic: boolean;
}

export const FONTS: FontDef[] = [
  { key: "inter", label: "Inter", family: "Inter", hasBold: true, hasItalic: true },
  { key: "playfair", label: "Playfair Display", family: "Playfair Display", hasBold: true, hasItalic: true },
  { key: "lora", label: "Lora", family: "Lora", hasBold: true, hasItalic: true },
  { key: "dm-serif", label: "DM Serif Display", family: "DM Serif Display", hasBold: false, hasItalic: true },
  { key: "bebas", label: "Bebas Neue", family: "Bebas Neue", hasBold: false, hasItalic: false },
  { key: "anton", label: "Anton", family: "Anton", hasBold: false, hasItalic: false },
  { key: "archivo-black", label: "Archivo Black", family: "Archivo Black", hasBold: false, hasItalic: false },
  { key: "special-elite", label: "Special Elite", family: "Special Elite", hasBold: false, hasItalic: false },
  { key: "courier-prime", label: "Courier Prime", family: "Courier Prime", hasBold: true, hasItalic: true },
  { key: "space-mono", label: "Space Mono", family: "Space Mono", hasBold: true, hasItalic: true },
  { key: "caveat", label: "Caveat", family: "Caveat", hasBold: true, hasItalic: false },
];

export const DEFAULT_FONT_KEY = "playfair";

export function getFont(key: string): FontDef {
  return FONTS.find((f) => f.key === key) ?? FONTS.find((f) => f.key === DEFAULT_FONT_KEY)!;
}

/** Dla Konva.Text */
export function konvaFontStyle(bold: boolean, italic: boolean): string {
  return `${italic ? "italic " : ""}${bold ? "bold" : "normal"}`;
}

/** Czeka aż przeglądarka pobierze właściwy plik czcionki (z podzbiorem na polskie znaki). */
export async function ensureFontLoaded(
  fontKey: string,
  bold: boolean,
  italic: boolean,
  sample = "ąćęłńóśźżĄĆĘŁŃÓŚŹŻ abc"
): Promise<void> {
  if (typeof document === "undefined" || !document.fonts) return;
  const { family } = getFont(fontKey);
  const spec = `${italic ? "italic " : ""}${bold ? 700 : 400} 24px "${family}"`;
  try {
    await document.fonts.load(spec, sample);
  } catch {
    // brak czcionki nie powinien blokować renderu
  }
}
