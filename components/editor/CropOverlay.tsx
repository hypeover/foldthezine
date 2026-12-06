"use client";

import { useEffect, useRef, useState, MutableRefObject } from "react";
import { Group, Image as KonvaImage, Rect, Transformer } from "react-konva";
import useImage from "use-image";
import Konva from "konva";
import { PhotoElement } from "@/lib/types";
import { Frame, Natural, getFullImageRect } from "@/lib/crop";

const MIN_FRAME = 30;

interface CropOverlayProps {
  photo: PhotoElement;
  nat: Natural;
  zoom: number;
  frameRef: MutableRefObject<Frame | null>;
}

/**
 * Tryb kadrowania: pokazuje cały oryginał przyciemniony, a obszar kadru normalnie.
 * Ramkę przesuwa się i skaluje; współrzędne są lokalne względem zdjęcia (obrót grupy działa sam).
 */
export default function CropOverlay({ photo, nat, zoom, frameRef }: CropOverlayProps) {
  const [image] = useImage(photo.src);
  const full = getFullImageRect(photo, nat);
  const [frame, setFrame] = useState<Frame>({
    x: 0,
    y: 0,
    width: photo.width,
    height: photo.height,
  });
  const rectRef = useRef<Konva.Rect>(null);
  const trRef = useRef<Konva.Transformer>(null);

  useEffect(() => {
    frameRef.current = frame;
  }, [frame, frameRef]);

  useEffect(() => {
    if (trRef.current && rectRef.current) {
      trRef.current.nodes([rectRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, []);

  const clampPosition = (x: number, y: number, w: number, h: number) => ({
    x: Math.min(Math.max(x, full.x), full.x + full.width - w),
    y: Math.min(Math.max(y, full.y), full.y + full.height - h),
  });

  const brightCrop = image
    ? {
        x: ((frame.x - full.x) / full.width) * nat.width,
        y: ((frame.y - full.y) / full.height) * nat.height,
        width: (frame.width / full.width) * nat.width,
        height: (frame.height / full.height) * nat.height,
      }
    : undefined;

  return (
    <>
      <Group x={photo.x} y={photo.y} rotation={photo.rotation}>
        <KonvaImage
          image={image}
          x={full.x}
          y={full.y}
          width={full.width}
          height={full.height}
          opacity={0.3}
          listening={false}
        />
        <KonvaImage
          image={image}
          crop={brightCrop}
          x={frame.x}
          y={frame.y}
          width={frame.width}
          height={frame.height}
          listening={false}
        />
        <Rect
          ref={rectRef}
          x={frame.x}
          y={frame.y}
          width={frame.width}
          height={frame.height}
          stroke="#2563eb"
          strokeWidth={2 / zoom}
          fill="rgba(0,0,0,0.001)"
          draggable
          onDragMove={(e) => {
            const node = e.target;
            const p = clampPosition(node.x(), node.y(), node.width(), node.height());
            node.position(p);
            setFrame((f) => ({ ...f, ...p }));
          }}
          onTransform={() => {
            const node = rectRef.current;
            if (!node) return;
            const w = node.width() * node.scaleX();
            const h = node.height() * node.scaleY();

            const left = Math.max(node.x(), full.x);
            const top = Math.max(node.y(), full.y);
            const right = Math.min(node.x() + w, full.x + full.width);
            const bottom = Math.min(node.y() + h, full.y + full.height);
            const next = {
              x: left,
              y: top,
              width: Math.max(MIN_FRAME, right - left),
              height: Math.max(MIN_FRAME, bottom - top),
            };

            node.setAttrs({ ...next, scaleX: 1, scaleY: 1 });
            setFrame(next);
          }}
        />
      </Group>
      <Transformer
        ref={trRef}
        rotateEnabled={false}
        keepRatio={false}
        flipEnabled={false}
        boundBoxFunc={(oldBox, newBox) =>
          newBox.width < MIN_FRAME * zoom || newBox.height < MIN_FRAME * zoom ? oldBox : newBox
        }
      />
    </>
  );
}
