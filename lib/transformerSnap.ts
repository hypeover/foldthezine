import type Konva from "konva";
import { Box, Guide, PageBounds, getResizeSnap, getSnapGuides } from "./snapping";
import { MIN_ELEMENT_SIZE, SNAP_SCREEN_PX } from "./constants";

/** Przyciąganie podczas przeciągania. Zwraca prowadnice do narysowania. */
export function snapDraggedNode(
  node: Konva.Node,
  size: { width: number; height: number },
  others: Box[],
  pageBounds: PageBounds,
  enabled: boolean
): Guide[] {
  if (!enabled) return [];

  const zoom = node.getStage()?.scaleX() ?? 1;
  const box: Box = { x: node.x(), y: node.y(), width: size.width, height: size.height };
  const { guides, snappedX, snappedY } = getSnapGuides(
    box,
    others,
    pageBounds,
    SNAP_SCREEN_PX / zoom
  );

  if (snappedX !== null) node.x(snappedX);
  if (snappedY !== null) node.y(snappedY);
  return guides;
}

/**
 * boundBoxFunc dla Transformera. Boxy z Transformera są ABSOLUTNE (zoom + przesunięcie widoku),
 * więc przeliczamy je na jednostki strony, przyciągamy i wracamy do absolutnych.
 */
export function makeBoundBoxFunc(
  getTransformer: () => Konva.Transformer | null,
  others: Box[],
  pageBounds: PageBounds,
  enabled: boolean,
  onGuides: (g: Guide[]) => void
) {
  type B = { x: number; y: number; width: number; height: number; rotation: number };

  return (oldBox: B, newBox: B): B => {
    const tr = getTransformer();
    const stage = tr?.getStage();
    if (!tr || !stage) return newBox;

    const s = stage.scaleX();
    const ox = stage.x();
    const oy = stage.y();

    const toPage = (b: B): B => ({
      x: (b.x - ox) / s,
      y: (b.y - oy) / s,
      width: b.width / s,
      height: b.height / s,
      rotation: b.rotation,
    });
    const toAbs = (b: B): B => ({
      x: b.x * s + ox,
      y: b.y * s + oy,
      width: b.width * s,
      height: b.height * s,
      rotation: b.rotation,
    });

    const newPage = toPage(newBox);
    if (newPage.width < MIN_ELEMENT_SIZE || newPage.height < MIN_ELEMENT_SIZE) return oldBox;
    if (!enabled) {
      onGuides([]);
      return newBox;
    }

    const { box, guides } = getResizeSnap(
      toPage(oldBox),
      newPage,
      tr.getActiveAnchor(),
      others,
      pageBounds,
      SNAP_SCREEN_PX / s
    );
    onGuides(guides);
    return toAbs(box);
  };
}
