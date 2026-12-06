import { Crop, PhotoElement } from "./types";

export interface Frame {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Natural {
  width: number;
  height: number;
}

const FULL: Crop = { x: 0, y: 0, width: 1, height: 1 };

export const cropOf = (photo: PhotoElement): Crop => photo.crop ?? FULL;

/** Punkt we współrzędnych lokalnych zdjęcia (lewy górny róg + obrót) -> współrzędne strony. */
export function localToPage(photo: PhotoElement, lx: number, ly: number) {
  const t = (photo.rotation * Math.PI) / 180;
  return {
    x: photo.x + lx * Math.cos(t) - ly * Math.sin(t),
    y: photo.y + lx * Math.sin(t) + ly * Math.cos(t),
  };
}

/** Prostokąt CAŁEGO oryginału (bez kadru) we współrzędnych lokalnych zdjęcia. */
export function getFullImageRect(photo: PhotoElement, nat: Natural): Frame {
  const c = cropOf(photo);
  const sx = photo.width / (c.width * nat.width);
  const sy = photo.height / (c.height * nat.height);
  return {
    x: -c.x * nat.width * sx,
    y: -c.y * nat.height * sy,
    width: nat.width * sx,
    height: nat.height * sy,
  };
}

const isFull = (c: Crop) =>
  c.x < 1e-4 && c.y < 1e-4 && c.width > 1 - 1e-4 && c.height > 1 - 1e-4;

/** Nowy kadr z ramki narysowanej na pełnym obrazie. Skala obrazu zostaje taka sama. */
export function applyCrop(photo: PhotoElement, nat: Natural, frame: Frame): Partial<PhotoElement> {
  const full = getFullImageRect(photo, nat);
  const crop: Crop = {
    x: (frame.x - full.x) / full.width,
    y: (frame.y - full.y) / full.height,
    width: frame.width / full.width,
    height: frame.height / full.height,
  };
  const origin = localToPage(photo, frame.x, frame.y);

  return {
    x: origin.x,
    y: origin.y,
    width: frame.width,
    height: frame.height,
    crop: isFull(crop) ? undefined : crop,
  };
}

/** Cofnięcie kadrowania: pole rozszerza się do całego oryginału, obraz nie zmienia skali ani położenia. */
export function resetCrop(photo: PhotoElement, nat: Natural): Partial<PhotoElement> {
  const full = getFullImageRect(photo, nat);
  return applyCrop(photo, nat, full);
}

/** Piksele oryginału, które faktycznie trafiają na papier. */
export function sourcePixels(photo: PhotoElement, nat: Natural) {
  const c = cropOf(photo);
  return { x: c.x * nat.width, y: c.y * nat.height, width: c.width * nat.width, height: c.height * nat.height };
}
