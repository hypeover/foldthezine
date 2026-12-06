"use client";

import { useRef, useEffect, useState } from "react";
import { Image as KonvaImage, Transformer } from "react-konva";
import useImage from "use-image";
import Konva from "konva";
import { PhotoElement } from "@/lib/types";
import { Guide, Box, PageBounds } from "@/lib/snapping";
import { makeBoundBoxFunc, snapDraggedNode } from "@/lib/transformerSnap";
import { MIN_ELEMENT_SIZE } from "@/lib/constants";
import { getDpiLevel, getPhotoDpi } from "@/lib/dpi";

interface PhotoLayerProps {
  photo: PhotoElement;
  isSelected: boolean;
  zoom: number;
  snapDrag: boolean;
  snapResize: boolean;
  onSelect: () => void;
  onChange: (attrs: Partial<PhotoElement>) => void;
  onContextMenu: (x: number, y: number) => void;
  onDoubleClick: () => void;
  otherBoxes: Box[];
  pageBounds: PageBounds;
  onGuidesChange: (guides: Guide[]) => void;
}

export default function PhotoLayer({
  photo,
  isSelected,
  zoom,
  snapDrag,
  snapResize,
  onSelect,
  onChange,
  onContextMenu,
  onDoubleClick,
  otherBoxes,
  pageBounds,
  onGuidesChange,
}: PhotoLayerProps) {
  const [image] = useImage(photo.src);
  const shapeRef = useRef<Konva.Image>(null);
  const trRef = useRef<Konva.Transformer>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (isSelected && trRef.current && shapeRef.current) {
      trRef.current.nodes([shapeRef.current]);
      trRef.current.getLayer()?.batchDraw();
    }
  }, [isSelected]);

  const crop =
    photo.crop && image
      ? {
          x: photo.crop.x * image.naturalWidth,
          y: photo.crop.y * image.naturalHeight,
          width: photo.crop.width * image.naturalWidth,
          height: photo.crop.height * image.naturalHeight,
        }
      : undefined;

  const lowQuality = getDpiLevel(getPhotoDpi(photo)) === "low";

  return (
    <>
      <KonvaImage
        ref={shapeRef}
        image={image}
        crop={crop}
        x={photo.x}
        y={photo.y}
        width={photo.width}
        height={photo.height}
        rotation={photo.rotation}
        draggable
        onClick={onSelect}
        onTap={onSelect}
        onDblClick={onDoubleClick}
        onDblTap={onDoubleClick}
        onContextMenu={(e) => {
          e.evt.preventDefault();
          onSelect();
          onContextMenu(e.evt.clientX, e.evt.clientY);
        }}
        onDragStart={() => {
          onSelect();
          setIsDragging(true);
        }}
        onDragMove={(e) => {
          const guides = snapDraggedNode(
            e.target,
            { width: photo.width, height: photo.height },
            otherBoxes,
            pageBounds,
            snapDrag
          );
          onGuidesChange(guides);
        }}
        onDragEnd={(e) => {
          onChange({ x: e.target.x(), y: e.target.y() });
          onGuidesChange([]);
          setIsDragging(false);
        }}
        onTransformEnd={() => {
          const node = shapeRef.current;
          if (!node) return;
          const scaleX = node.scaleX();
          const scaleY = node.scaleY();
          node.scaleX(1);
          node.scaleY(1);
          onChange({
            x: node.x(),
            y: node.y(),
            width: Math.max(MIN_ELEMENT_SIZE, node.width() * scaleX),
            height: Math.max(MIN_ELEMENT_SIZE, node.height() * scaleY),
            rotation: node.rotation(),
          });
          onGuidesChange([]);
        }}
        stroke="#ef4444"
        strokeWidth={2 / zoom}
        strokeEnabled={lowQuality}
        shadowColor="black"
        shadowOpacity={isDragging ? 0.35 : 0}
        shadowBlur={isDragging ? 18 : 0}
        shadowOffsetX={isDragging ? 6 : 0}
        shadowOffsetY={isDragging ? 10 : 0}
      />
      {isSelected && (
        <Transformer
          ref={trRef}
          rotateEnabled={true}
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
