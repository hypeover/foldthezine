import { LibraryPhoto, PhotoElement, TextElement } from "./types";
import { DEFAULT_INSERT_WIDTH, PAGE_HEIGHT } from "./constants";
import { DEFAULT_FONT_KEY } from "./fonts";

export function makePhotoElement(
  photo: LibraryPhoto,
  pageWidth: number,
  index = 0
): PhotoElement {
  const width = DEFAULT_INSERT_WIDTH;
  const height = width * (photo.naturalHeight / photo.naturalWidth);

  return {
    id: crypto.randomUUID(),
    libraryId: photo.id,
    src: photo.src,
    x: pageWidth / 2 - width / 2 + index * 20,
    y: PAGE_HEIGHT / 2 - height / 2 + index * 20,
    width,
    height,
    rotation: 0,
    naturalWidth: photo.naturalWidth,
    naturalHeight: photo.naturalHeight,
  };
}

export function makeTextElement(pageWidth: number): TextElement {
  const width = 400;
  return {
    id: crypto.randomUUID(),
    text: "Tekst",
    x: pageWidth / 2 - width / 2,
    y: PAGE_HEIGHT / 2 - 40,
    width,
    rotation: 0,
    fontKey: DEFAULT_FONT_KEY,
    fontSize: 64,
    color: "#111111",
    align: "center",
    bold: false,
    italic: false,
    lineHeight: 1.2,
  };
}
