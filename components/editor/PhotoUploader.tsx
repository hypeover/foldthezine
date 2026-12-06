"use client";

import { useState, useCallback } from "react";
import { toast } from "sonner";
import { importFiles } from "@/lib/importPhotos";
import { Upload } from "lucide-react";

export default function PhotoUploader() {
  const [isDragging, setIsDragging] = useState(false);

  const processFiles = useCallback(async (files: FileList | File[]) => {
    try {
      await importFiles(files);
    } catch (err) {
      console.error(err);
      toast.error("Nie udało się zapisać zdjęć w przeglądarce (brak miejsca?)");
    }
  }, []);

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files?.length) processFiles(e.dataTransfer.files);
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.length) processFiles(e.target.files);
    e.target.value = "";
  };

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={handleDrop}
      className={`flex flex-col items-center justify-center gap-2 border-2 border-dashed rounded-lg p-6 cursor-pointer transition-colors ${
        isDragging ? "border-primary bg-primary/5" : "border-gray-300 hover:border-gray-400"
      }`}
    >
      <Upload size={24} className="text-muted-foreground" />
      <span className="text-sm text-muted-foreground text-center">
        Przeciągnij zdjęcia tutaj
        <br />
        albo kliknij, żeby wybrać
      </span>
      <input
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileInput}
        className="hidden"
      />
    </label>
  );
}
