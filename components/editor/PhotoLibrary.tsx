"use client";

import Image from "next/image";
import { useProjectStore } from "@/lib/store";
import { X, Check } from "lucide-react";
import PhotoUploader from "./PhotoUploader";
import { makePhotoElement } from "@/lib/placePhotos";
import { PAGE_WIDTH } from "@/lib/constants";


export default function PhotoLibrary() {
  const library = useProjectStore((s) => s.library);
  const removeFromLibrary = useProjectStore((s) => s.removeFromLibrary);
  const addPhotoToCurrentSpread = useProjectStore((s) => s.addPhotoToCurrentSpread);
  const spreads = useProjectStore((s) => s.spreads);
  const currentSpreadIndex = useProjectStore((s) => s.currentSpreadIndex);

  const usedOnCurrentSpread = new Set(
    spreads[currentSpreadIndex]?.photos.map((p) => p.libraryId) ?? []
  );

  const handleAddToCanvas = (photo: (typeof library)[number]) => {
    const isCover = spreads[currentSpreadIndex]?.rightPageNumber === undefined;
    const pageWidth = isCover ? PAGE_WIDTH : PAGE_WIDTH * 2;

    addPhotoToCurrentSpread(makePhotoElement(photo, pageWidth));
  };

  return (
    <div className="flex flex-col gap-3 p-4 flex-1 min-h-0 overflow-y-auto">
      <h3 className="text-sm font-medium">Biblioteka zdjęć</h3>

      <PhotoUploader />

      <div className="grid grid-cols-2 gap-2 mt-2">
        {library.map((photo) => {
          const isUsed = usedOnCurrentSpread.has(photo.id);

          return (
            <div
              key={photo.id}
              className={`relative group cursor-pointer rounded-md overflow-hidden border-2 aspect-square transition-colors ${
                isUsed ? "border-primary" : "border-gray-200"
              }`}
              onClick={() => handleAddToCanvas(photo)}
            >
              <Image
                src={photo.src}
                alt={photo.name}
                fill
                className="object-cover"
                unoptimized
              />

              {isUsed && (
                <div className="absolute top-1 left-1 bg-primary text-primary-foreground rounded-full p-0.5">
                  <Check size={10} />
                </div>
              )}

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  removeFromLibrary(photo.id);
                }}
                className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <X size={12} />
              </button>
            </div>
          );
        })}
      </div>

      {library.length === 0 && (
        <p className="text-xs text-muted-foreground text-center mt-4">Brak wgranych zdjęć</p>
      )}
    </div>
  );
}
