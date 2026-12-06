"use client";

import { useCallback, useRef, useState, useEffect } from "react";
import Konva from "konva";
import { toast } from "sonner";
import { Copy, Crop, Maximize2, Trash2, Undo2 } from "lucide-react";
import PhotoLayer from "./PhotoLayer";
import TextLayer from "./TextLayer";
import CropOverlay from "./CropOverlay";
import PhotoContextMenu, { ContextMenuItem } from "./PhotoContextMenu";
import SpreadNav from "./SpreadNav";
import SpreadStrip from "./SpreadStrip";
import Toolbar from "./Toolbar";
import { useEditorShortcuts } from "./useEditorShortcuts";
import { useProjectStore } from "@/lib/store";
import { importFiles } from "@/lib/importPhotos";
import { exportProjectFile, importProjectFile } from "@/lib/projectFile";
import { makePhotoElement, makeTextElement } from "@/lib/placePhotos";
import { Frame, Natural, applyCrop, resetCrop } from "@/lib/crop";
import { getDpiLevel, getPhotoDpi, countLowDpi } from "@/lib/dpi";
import { Guide, Box, PageBounds } from "@/lib/snapping";
import { PAGE_HEIGHT, PAGE_WIDTH, SAFE_MARGIN } from "@/lib/constants";
import { Stage, Layer, Rect, Line, Text } from "react-konva";

const MIN_ZOOM = 0.1;
const MAX_ZOOM = 4;

export default function Canvas() {
  const spreads = useProjectStore((s) => s.spreads);
  const currentSpreadIndex = useProjectStore((s) => s.currentSpreadIndex);
  const selectedId = useProjectStore((s) => s.selectedId);
  const library = useProjectStore((s) => s.library);
  const snapDrag = useProjectStore((s) => s.snapDrag);
  const snapResize = useProjectStore((s) => s.snapResize);
  const showSafeMargin = useProjectStore((s) => s.showSafeMargin);
  const setSelectedId = useProjectStore((s) => s.setSelectedId);
  const addPhotoToCurrentSpread = useProjectStore((s) => s.addPhotoToCurrentSpread);
  const updatePhotoInCurrentSpread = useProjectStore((s) => s.updatePhotoInCurrentSpread);
  const addTextToCurrentSpread = useProjectStore((s) => s.addTextToCurrentSpread);
  const updateTextInCurrentSpread = useProjectStore((s) => s.updateTextInCurrentSpread);
  const duplicateSelected = useProjectStore((s) => s.duplicateSelected);
  const removeSelected = useProjectStore((s) => s.removeSelected);
  const resetProject = useProjectStore((s) => s.resetProject);

  const currentSpread = spreads[currentSpreadIndex];
  const isCover = currentSpread.rightPageNumber === undefined;
  const pageWidth = isCover ? PAGE_WIDTH : PAGE_WIDTH * 2;

  const fileInputRef = useRef<HTMLInputElement>(null);
  const projectInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<Konva.Stage>(null);
  const isFirstRender = useRef(true);
  const cropFrameRef = useRef<Frame | null>(null);

  const [containerSize, setContainerSize] = useState({ width: 800, height: 600 });
  const [zoom, setZoom] = useState(1);
  const [stagePos, setStagePos] = useState({ x: 0, y: 0 });
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number } | null>(null);
  const [guides, setGuides] = useState<Guide[]>([]);
  const [textHeights, setTextHeights] = useState<Record<string, number>>({});
  const [cropId, setCropId] = useState<string | null>(null);

  const selectedPhoto = currentSpread.photos.find((p) => p.id === selectedId);
  const selectedText = currentSpread.texts.find((t) => t.id === selectedId);
  const cropPhoto = currentSpread.photos.find((p) => p.id === cropId);
  const cropping = !!cropPhoto;

  const handleMeasure = useCallback((id: string, height: number) => {
    setTextHeights((prev) => (Math.abs((prev[id] ?? 0) - height) < 0.5 ? prev : { ...prev, [id]: height }));
  }, []);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const updateSize = () => {
      setContainerSize({ width: container.clientWidth, height: container.clientHeight });
    };

    updateSize();
    const observer = new ResizeObserver(updateSize);
    observer.observe(container);
    return () => observer.disconnect();
  }, []);

  // przesuwanie widoku środkowym przyciskiem myszy, także gdy kursor jest nad zdjęciem
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let last: { x: number; y: number } | null = null;

    const onDown = (e: MouseEvent) => {
      if (e.button !== 1) return;
      e.preventDefault();
      // faza przechwytywania: Konva nie zobaczy tego kliknięcia, więc nie zacznie przeciągać zdjęcia
      e.stopPropagation();
      last = { x: e.clientX, y: e.clientY };
      container.style.cursor = "grabbing";
    };

    const onMove = (e: MouseEvent) => {
      if (!last) return;
      const dx = e.clientX - last.x;
      const dy = e.clientY - last.y;
      last = { x: e.clientX, y: e.clientY };
      setStagePos((p) => ({ x: p.x + dx, y: p.y + dy }));
    };

    const onUp = (e: MouseEvent) => {
      if (e.button !== 1 || !last) return;
      last = null;
      container.style.cursor = "";
    };

    container.addEventListener("mousedown", onDown, true);
    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onUp);
    return () => {
      container.removeEventListener("mousedown", onDown, true);
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onUp);
    };
  }, []);

  const fitToPage = (animate = true) => {
    const stage = stageRef.current;
    if (!stage) return;

    const padding = 80;
    const scaleX = (containerSize.width - padding) / pageWidth;
    const scaleY = (containerSize.height - padding) / PAGE_HEIGHT;
    const fitScale = Math.min(scaleX, scaleY, 1.5);

    const targetX = (containerSize.width - pageWidth * fitScale) / 2;
    const targetY = (containerSize.height - PAGE_HEIGHT * fitScale) / 2;

    if (!animate) {
      setZoom(fitScale);
      setStagePos({ x: targetX, y: targetY });
      return;
    }

    const tween = new Konva.Tween({
      node: stage,
      duration: 0.35,
      easing: Konva.Easings.EaseInOut,
      scaleX: fitScale,
      scaleY: fitScale,
      x: targetX,
      y: targetY,
      onFinish: () => {
        setZoom(fitScale);
        setStagePos({ x: targetX, y: targetY });
      },
    });

    tween.play();
  };

  useEffect(() => {
    if (containerSize.width > 0) {
      fitToPage(!isFirstRender.current);
      isFirstRender.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSpreadIndex, containerSize.width, containerSize.height]);

  // zmiana rozkładówki albo zaznaczenia kończy kadrowanie bez zapisu
  useEffect(() => {
    setCropId(null);
  }, [currentSpreadIndex]);

  useEffect(() => {
    if (cropId && selectedId !== cropId) setCropId(null);
  }, [selectedId, cropId]);

  const handleWheel = (e: Konva.KonvaEventObject<WheelEvent>) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const oldScale = zoom;
    const mousePointTo = {
      x: (pointer.x - stagePos.x) / oldScale,
      y: (pointer.y - stagePos.y) / oldScale,
    };

    const direction = e.evt.deltaY > 0 ? -1 : 1;
    const scaleBy = 1.08;
    const newScale = Math.max(
      MIN_ZOOM,
      Math.min(direction > 0 ? oldScale * scaleBy : oldScale / scaleBy, MAX_ZOOM)
    );

    setZoom(newScale);
    setStagePos({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  // ---- kadrowanie ----
  const getNatural = (photoId: string): Natural | null => {
    const photo = currentSpread.photos.find((p) => p.id === photoId);
    if (!photo) return null;
    if (photo.naturalWidth > 0 && photo.naturalHeight > 0) {
      return { width: photo.naturalWidth, height: photo.naturalHeight };
    }
    const lib = library.find((l) => l.id === photo.libraryId);
    return lib ? { width: lib.naturalWidth, height: lib.naturalHeight } : null;
  };

  const startCrop = (id?: string) => {
    const target = id ?? (selectedPhoto?.id ?? null);
    if (!target) return;
    if (!getNatural(target)) {
      toast.error("Nie znam rozmiaru oryginału tego zdjęcia, kadrowanie niedostępne");
      return;
    }
    setSelectedId(target);
    cropFrameRef.current = null;
    setCropId(target);
  };

  const applyCropNow = useCallback(() => {
    const photo = cropPhoto;
    const frame = cropFrameRef.current;
    const nat = photo ? getNatural(photo.id) : null;
    if (photo && frame && nat) {
      updatePhotoInCurrentSpread(photo.id, {
        ...applyCrop(photo, nat, frame),
        naturalWidth: nat.width,
        naturalHeight: nat.height,
      });
    }
    setCropId(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cropPhoto, updatePhotoInCurrentSpread, library]);

  const cancelCrop = useCallback(() => setCropId(null), []);

  useEditorShortcuts({ cropping, onApplyCrop: applyCropNow, onCancelCrop: cancelCrop });

  // ---- wstawianie ----
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files?.length) return;

    try {
      const imported = await importFiles(files);
      imported.forEach((photo, i) => {
        addPhotoToCurrentSpread(makePhotoElement(photo, pageWidth, i));
      });
    } catch (err) {
      console.error(err);
      toast.error("Nie udało się zapisać zdjęcia w przeglądarce (brak miejsca?)");
    }

    e.target.value = "";
  };

  const handleAddText = () => {
    const text = makeTextElement(pageWidth);
    addTextToCurrentSpread(text);
    setSelectedId(text.id);
  };

  // ---- projekt ----
  const handleSaveProject = async () => {
    try {
      const blob = await exportProjectFile();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "zine.foldthezine";
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Projekt zapisany do pliku");
    } catch (err) {
      console.error(err);
      toast.error("Nie udało się zapisać projektu");
    }
  };

  const handleOpenProject = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!window.confirm("Wczytanie projektu zastąpi aktualny. Kontynuować?")) return;

    try {
      await importProjectFile(file);
      toast.success("Projekt wczytany");
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Nie udało się wczytać projektu");
    }
  };

  const handleReset = async () => {
    if (!window.confirm("Zacząć nowy projekt? Aktualny zostanie usunięty z przeglądarki.")) return;
    await resetProject();
    toast.success("Nowy projekt");
  };

  // ---- prowadnice i boxy do przyciągania ----
  const pagesInSpread = isCover ? 1 : 2;
  const marginLines: number[] = [];
  if (showSafeMargin) {
    for (let p = 0; p < pagesInSpread; p++) {
      marginLines.push(p * PAGE_WIDTH + SAFE_MARGIN, (p + 1) * PAGE_WIDTH - SAFE_MARGIN);
    }
  }

  const pageBounds: PageBounds = {
    width: pageWidth,
    height: PAGE_HEIGHT,
    verticalGuides: [
      ...(isCover ? [pageWidth / 2] : [pageWidth / 2, pageWidth / 4, (pageWidth * 3) / 4]),
      ...marginLines,
    ],
    horizontalGuides: showSafeMargin ? [SAFE_MARGIN, PAGE_HEIGHT - SAFE_MARGIN] : [],
  };

  const boxesExcept = (id: string): Box[] => [
    ...currentSpread.photos
      .filter((p) => p.id !== id)
      .map((p) => ({ x: p.x, y: p.y, width: p.width, height: p.height })),
    ...currentSpread.texts
      .filter((t) => t.id !== id)
      .map((t) => ({ x: t.x, y: t.y, width: t.width, height: textHeights[t.id] ?? t.fontSize * t.lineHeight })),
  ];

  // ---- menu kontekstowe ----
  const menuItems: ContextMenuItem[] = [];
  if (selectedPhoto) {
    menuItems.push({ label: "Kadruj", icon: <Crop size={14} />, onClick: () => startCrop(selectedPhoto.id) });
    if (selectedPhoto.crop) {
      menuItems.push({
        label: "Resetuj kadr",
        icon: <Undo2 size={14} />,
        onClick: () => {
          const nat = getNatural(selectedPhoto.id);
          if (nat) updatePhotoInCurrentSpread(selectedPhoto.id, resetCrop(selectedPhoto, nat));
        },
      });
    }
  }
  if (selectedPhoto || selectedText) {
    menuItems.push({ label: "Duplikuj", icon: <Copy size={14} />, onClick: duplicateSelected });
    menuItems.push({
      label: selectedText ? "Usuń tekst" : "Usuń zdjęcie",
      icon: <Trash2 size={14} />,
      onClick: removeSelected,
      danger: true,
    });
  }

  // ---- jakość wydruku ----
  const selectedDpi = selectedPhoto ? getPhotoDpi(selectedPhoto) : null;
  const selectedLevel = getDpiLevel(selectedDpi);
  const lowOnSpread = currentSpread.photos.filter((p) => getDpiLevel(getPhotoDpi(p)) === "low").length;
  const lowTotal = countLowDpi(spreads);

  const levelStyle = {
    ok: "bg-green-100 text-green-800",
    warn: "bg-amber-100 text-amber-800",
    low: "bg-red-100 text-red-800",
    unknown: "bg-gray-100 text-gray-700",
  }[selectedLevel];

  const levelText = {
    ok: "dobra jakość",
    warn: "wystarczająca, ale na granicy",
    low: "za niska do druku",
    unknown: "",
  }[selectedLevel];

  const marginRects = Array.from({ length: pagesInSpread }, (_, p) => p);

  const emptyPageNumbers = Array.from({ length: pagesInSpread }, (_, p) => {
    const from = p * PAGE_WIDTH;
    const to = from + PAGE_WIDTH;
    const overlaps = (x: number, w: number) => x < to && x + w > from;
    const used =
      currentSpread.photos.some((ph) => overlaps(ph.x, ph.width)) ||
      currentSpread.texts.some((t) => overlaps(t.x, t.width));
    return used ? null : { x: from, n: p === 0 ? currentSpread.leftPageNumber : currentSpread.rightPageNumber! };
  }).filter((v): v is { x: number; n: number } => v !== null);

  return (
    <div className="flex flex-col h-full min-h-0 p-4 gap-2">
      <SpreadNav />

      <Toolbar
        zoom={zoom}
        cropping={cropping}
        canCrop={!!selectedPhoto}
        onZoomIn={() => setZoom((z) => Math.min(MAX_ZOOM, z * 1.2))}
        onZoomOut={() => setZoom((z) => Math.max(MIN_ZOOM, z / 1.2))}
        onFit={() => fitToPage()}
        onAddPhoto={() => fileInputRef.current?.click()}
        onAddText={handleAddText}
        onStartCrop={() => startCrop()}
        onApplyCrop={applyCropNow}
        onCancelCrop={cancelCrop}
        onSaveProject={handleSaveProject}
        onOpenProject={() => projectInputRef.current?.click()}
        onReset={handleReset}
      />
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />
      <input
        ref={projectInputRef}
        type="file"
        accept=".foldthezine,.zip"
        onChange={handleOpenProject}
        className="hidden"
      />

      <div
        ref={containerRef}
        className="flex-1 min-h-0 overflow-hidden bg-gray-100 rounded-md relative"
      >
        <div className="absolute top-2 left-2 z-10 flex flex-col gap-1 items-start pointer-events-none">
          {selectedPhoto && selectedDpi !== null && (
            <span className={`text-xs rounded-full px-2.5 py-1 shadow-sm ${levelStyle}`}>
              {Math.round(selectedDpi)} DPI — {levelText}
            </span>
          )}
          {lowTotal > 0 && (
            <span className="text-xs rounded-full px-2.5 py-1 shadow-sm bg-red-100 text-red-800">
              ⚠ {lowOnSpread > 0 ? `${lowOnSpread} na tej rozkładówce, ` : ""}
              {lowTotal} w całym zinie poniżej 150 DPI (czerwona ramka)
            </span>
          )}
          {cropping && (
            <span className="text-xs rounded-full px-2.5 py-1 shadow-sm bg-blue-100 text-blue-800 flex items-center gap-1">
              <Maximize2 size={12} /> Kadrowanie: przesuń i zmień ramkę, Enter zatwierdza, Esc anuluje
            </span>
          )}
        </div>

        <Stage
          ref={stageRef}
          width={containerSize.width}
          height={containerSize.height}
          scaleX={zoom}
          scaleY={zoom}
          x={stagePos.x}
          y={stagePos.y}
          draggable
          onWheel={handleWheel}
          onDragEnd={(e) => {
            if (e.target === stageRef.current) {
              setStagePos({ x: e.target.x(), y: e.target.y() });
            }
          }}
          onMouseDown={(e) => {
            const clickedOnBackground =
              e.target === e.target.getStage() || e.target.name() === "page-background";
            if (clickedOnBackground && !cropping) setSelectedId(null);
          }}
        >
          <Layer>
            <Rect
              name="page-background"
              x={0}
              y={0}
              width={pageWidth}
              height={PAGE_HEIGHT}
              fill="white"
              shadowColor="black"
              shadowOpacity={0.15}
              shadowBlur={20}
              shadowOffsetY={4}
            />

            {!isCover && (
              <Line
                points={[pageWidth / 2, 0, pageWidth / 2, PAGE_HEIGHT]}
                stroke="#ddd"
                dash={[4, 4]}
                listening={false}
              />
            )}

            {emptyPageNumbers.map(({ x, n }) => (
              <Text
                key={`pagenum-${n}`}
                x={x}
                y={PAGE_HEIGHT / 2 - 90}
                width={PAGE_WIDTH}
                align="center"
                text={String(n)}
                fontSize={180}
                fontStyle="bold"
                fill="#ececec"
                listening={false}
              />
            ))}

            {currentSpread.photos.map((photo) =>
              photo.id === cropId ? (
                <CropOverlay
                  key={photo.id}
                  photo={photo}
                  nat={getNatural(photo.id)!}
                  zoom={zoom}
                  frameRef={cropFrameRef}
                />
              ) : (
                <PhotoLayer
                  key={photo.id}
                  photo={photo}
                  zoom={zoom}
                  isSelected={photo.id === selectedId && !cropping}
                  snapDrag={snapDrag}
                  snapResize={snapResize}
                  onSelect={() => !cropping && setSelectedId(photo.id)}
                  onChange={(attrs) => updatePhotoInCurrentSpread(photo.id, attrs)}
                  onContextMenu={(x, y) => !cropping && setContextMenu({ x, y })}
                  onDoubleClick={() => !cropping && startCrop(photo.id)}
                  otherBoxes={boxesExcept(photo.id)}
                  pageBounds={pageBounds}
                  onGuidesChange={setGuides}
                />
              )
            )}

            {currentSpread.texts.map((text) => (
              <TextLayer
                key={text.id}
                text={text}
                isSelected={text.id === selectedId && !cropping}
                snapDrag={snapDrag}
                snapResize={snapResize}
                onSelect={() => !cropping && setSelectedId(text.id)}
                onChange={(attrs) => updateTextInCurrentSpread(text.id, attrs)}
                onContextMenu={(x, y) => !cropping && setContextMenu({ x, y })}
                onMeasure={handleMeasure}
                otherBoxes={boxesExcept(text.id)}
                pageBounds={pageBounds}
                onGuidesChange={setGuides}
              />
            ))}

            {showSafeMargin &&
              marginRects.map((p) => (
                <Rect
                  key={`margin-${p}`}
                  x={p * PAGE_WIDTH + SAFE_MARGIN}
                  y={SAFE_MARGIN}
                  width={PAGE_WIDTH - SAFE_MARGIN * 2}
                  height={PAGE_HEIGHT - SAFE_MARGIN * 2}
                  stroke="#38bdf8"
                  strokeWidth={1 / zoom}
                  dash={[6 / zoom, 6 / zoom]}
                  listening={false}
                />
              ))}

            {guides.map((guide, i) =>
              guide.orientation === "V" ? (
                <Line
                  key={`guide-${i}`}
                  points={[guide.lineGuide, 0, guide.lineGuide, PAGE_HEIGHT]}
                  stroke="#ff4d6d"
                  strokeWidth={1 / zoom}
                  dash={[4 / zoom, 4 / zoom]}
                  listening={false}
                />
              ) : (
                <Line
                  key={`guide-${i}`}
                  points={[0, guide.lineGuide, pageWidth, guide.lineGuide]}
                  stroke="#ff4d6d"
                  strokeWidth={1 / zoom}
                  dash={[4 / zoom, 4 / zoom]}
                  listening={false}
                />
              )
            )}
          </Layer>
        </Stage>
      </div>

      <SpreadStrip />

      {contextMenu && menuItems.length > 0 && (
        <PhotoContextMenu
          x={contextMenu.x}
          y={contextMenu.y}
          items={menuItems}
          onClose={() => setContextMenu(null)}
        />
      )}
    </div>
  );
}
