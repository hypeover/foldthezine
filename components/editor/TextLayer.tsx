"use client";

import { useRef, useEffect } from "react";
import { Text as KonvaText, Transformer } from "react-konva";
import Konva from "konva";
import { TextElement } from "@/lib/types";
import { Guide, Box, PageBounds } from "@/lib/snapping";
import { makeBoundBoxFunc, snapDraggedNode } from "@/lib/transformerSnap";
import { ensureFontLoaded, getFont, konvaFontStyle } from "@/lib/fonts";

interface TextLayerProps {
  text: TextElement;
  isSelected: boolean;
  snapDrag: boolean;
  snapResize: boolean;
  onSelect: () => void;
  onChange: (attrs: Partial<TextElement>) => void;
  onContextMenu: (x: number, y: number) => void;
  onMeasure: (id: string, height: number) => void;
  otherBoxes: Box[];
  pageBounds: PageBounds;
  onGuidesChange: (guides: Guide[]) => void;
}

export default function TextLayer({
  text,
  isSelected,
  snapDrag,
  snapResize,
  onSelect,
  onChange,
  onContextMenu,
  onMeasure,
  otherBoxes,
  pageBounds,
  onGuidesChange,
}: TextLayerProps) {
  const shapeRef = useRef<Konva.Text>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const family = getFont(text.fontKey).family;

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected]);

  // wysokość wynika z tekstu – Canvas potrzebuje jej do przyciągania do tego pola
  useEffect(() => {
    if (shapeRef.current) onMeasure(text.id, shapeRef.current.height());
    // wysokość tekstu nie jest atrybutem Konvy, więc ramka Transformera sama się nie odświeży
    trRef.current?.forceUpdate();
    trRef.current?.getLayer()?.batchDraw();
  }, [text.text, text.width, text.fontSize, text.fontKey, text.bold, text.italic, text.lineHeight, text.id, onMeasure]);

  // Konva liczy zawijanie przy zmianie atrybutu; gdy czcionka dopiero się pobrała, trzeba to wymusić
  useEffect(() => {
    let alive = true;
    ensureFontLoaded(text.fontKey, text.bold, text.italic, text.text).then(() => {
      const node = shapeRef.current;
      if (!alive || !node) return;
      node.fontFamily("sans-serif");
      node.fontFamily(family);
      node.getLayer()?.batchDraw();
      onMeasure(text.id, node.height());
      trRef.current?.forceUpdate();
    });
    return () => {
      alive = false;
    };
  }, [text.fontKey, text.bold, text.italic, text.text, text.id, family, onMeasure]);

  return (
    <>
      <KonvaText
        ref={shapeRef}
        x={text.x}
        y={text.y}
        width={text.width}
        rotation={text.rotation}
        text={text.text}
        fontFamily={family}
        fontSize={text.fontSize}
        fontStyle={konvaFontStyle(text.bold, text.italic)}
        fill={text.color}
        align={text.align}
        lineHeight={text.lineHeight}
        draggable
        onClick={onSelect}
        onTap={onSelect}
        onContextMenu={(e) => {
          e.evt.preventDefault();
          onSelect();
          onContextMenu(e.evt.clientX, e.evt.clientY);
        }}
        onDragStart={onSelect}
        onDragMove={(e) => {
          const node = e.target;
          onGuidesChange(
            snapDraggedNode(
              node,
              { width: node.width(), height: node.height() },
              otherBoxes,
              pageBounds,
              snapDrag
            )
          );
        }}
        onDragEnd={(e) => {
          onChange({ x: e.target.x(), y: e.target.y() });
          onGuidesChange([]);
        }}
        onTransformEnd={() => {
          const node = shapeRef.current;
          if (!node) return;
          const sx = node.scaleX();
          const sy = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);

          const base = { x: node.x(), y: node.y(), rotation: node.rotation() };
          const sideHandle = Math.abs(sy - 1) < 0.001; // środkowe uchwyty zmieniają tylko szerokość
          if (sideHandle) {
            onChange({ ...base, width: Math.max(40, node.width() * sx) });
          } else {
            // uchwyty narożne skalują całość, czyli wielkość liter
            onChange({
              ...base,
              fontSize: Math.max(6, Math.round(text.fontSize * sx)),
              width: Math.max(40, node.width() * sx),
            });
          }
          onGuidesChange([]);
        }}
      />
      {isSelected && (
        <Transformer
          ref={trRef}
          rotateEnabled={true}
          enabledAnchors={[
            "top-left",
            "top-right",
            "bottom-left",
            "bottom-right",
            "middle-left",
            "middle-right",
          ]}
          boundBoxFunc={makeBoundBoxFunc(
            () => trRef.current,
            otherBoxes,
            pageBounds,
            snapResize,
            onGuidesChange
          )}
        />
      )}
    </>
  );
}
