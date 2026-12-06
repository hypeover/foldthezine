export const PAGE_WIDTH = 794;
export const PAGE_HEIGHT = 1123;

// szerokość strony A5 w calach (148 mm) – do liczenia DPI
export const PAGE_WIDTH_INCHES = 148 / 25.4;

// margines bezpieczny: ok. 10 mm (domowe drukarki same obcinają ~3–5 mm brzegu)
export const SAFE_MARGIN = Math.round((10 / 148) * PAGE_WIDTH);

export const DEFAULT_INSERT_WIDTH = 250;

export const MIN_DPI_WARN = 150;
export const MIN_DPI_OK = 200;

// ile pikseli przesuwają strzałki (z Shiftem)
export const NUDGE = 1;
export const NUDGE_BIG = 10;

export const SNAP_SCREEN_PX = 8;
export const MIN_ELEMENT_SIZE = 20;
