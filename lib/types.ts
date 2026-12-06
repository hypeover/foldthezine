// kadr jako ułamki oryginalnego obrazka (0–1)
export interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PhotoElement {
  id: string;
  libraryId: string; // klucz blobu w IndexedDB (= id zdjęcia z biblioteki)
  src: string;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  naturalWidth: number; // 0 = nieznane (stare projekty)
  naturalHeight: number;
  crop?: Crop;
}

export type TextAlign = "left" | "center" | "right";

export interface TextElement {
  id: string;
  text: string;
  x: number;
  y: number;
  width: number; // szerokość pola tekstu (zawijanie), wysokość wynika z tekstu
  rotation: number;
  fontKey: string;
  fontSize: number;
  color: string;
  align: TextAlign;
  bold: boolean;
  italic: boolean;
  lineHeight: number;
}

export interface LibraryPhoto {
  id: string;
  src: string;
  name: string;
  naturalWidth: number;
  naturalHeight: number;
}

export interface Spread {
  id: string;
  leftPageNumber: number;
  rightPageNumber?: number; // undefined = pojedyncza okładka
  photos: PhotoElement[];
  texts: TextElement[];
}
