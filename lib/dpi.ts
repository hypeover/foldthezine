import { Spread, PhotoElement } from "./types";
import { PAGE_WIDTH, PAGE_WIDTH_INCHES, MIN_DPI_WARN, MIN_DPI_OK } from "./constants";
import { cropOf } from "./crop";

/** Efektywne DPI na wydruku (A5). null = nieznany rozmiar oryginału. */
export function getPhotoDpi(photo: PhotoElement): number | null {
  if (!photo.naturalWidth || !photo.naturalHeight) return null;
  const c = cropOf(photo);
  const inchesPerPx = PAGE_WIDTH_INCHES / PAGE_WIDTH;
  const dpiX = (photo.naturalWidth * c.width) / (photo.width * inchesPerPx);
  const dpiY = (photo.naturalHeight * c.height) / (photo.height * inchesPerPx);
  return Math.min(dpiX, dpiY);
}

export type DpiLevel = "ok" | "warn" | "low" | "unknown";

export function getDpiLevel(dpi: number | null): DpiLevel {
  if (dpi === null) return "unknown";
  if (dpi < MIN_DPI_WARN) return "low";
  if (dpi < MIN_DPI_OK) return "warn";
  return "ok";
}

export function countLowDpi(spreads: Spread[]): number {
  let n = 0;
  for (const s of spreads) for (const p of s.photos) if (getDpiLevel(getPhotoDpi(p)) === "low") n++;
  return n;
}
