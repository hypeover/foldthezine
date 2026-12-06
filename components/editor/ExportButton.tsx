"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Download } from "lucide-react";
import { toast } from "sonner";
import { useProjectStore } from "@/lib/store";
import { exportZineToPdf } from "@/lib/pdfExport";
import { countLowDpi } from "@/lib/dpi";

export default function ExportButton() {
  const spreads = useProjectStore((s) => s.spreads);
  const [loading, setLoading] = useState(false);

  const handleExport = async () => {
    setLoading(true);
    try {
      const { blob, padding } = await exportZineToPdf(spreads);

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "zine.pdf";
      a.click();
      URL.revokeObjectURL(url);

      const low = countLowDpi(spreads);
      if (low > 0) {
        toast.warning(
          `${low} zdjęć ma poniżej 150 DPI – na papierze mogą wyglądać nieostro (czerwona ramka w edytorze).`
        );
      }

      if (padding > 0) {
        toast.info(`Dodano ${padding} puste strony przed tylną okładką, żeby zgadzała się liczba arkuszy.`);
      } else {
        toast.success("PDF wyeksportowany!");
      }
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Błąd podczas eksportu PDF");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button onClick={handleExport} disabled={loading} size="sm">
      <Download size={14} className="mr-2" />
      {loading ? "Generuję..." : "Eksportuj PDF"}
    </Button>
  );
}
