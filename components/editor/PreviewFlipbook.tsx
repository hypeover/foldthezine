"use client";

import { forwardRef, useEffect, useRef, useState } from "react";
import HTMLFlipBook from "react-pageflip";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { BookOpen, Loader2, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { useProjectStore } from "@/lib/store";
import { renderAllPages } from "@/lib/renderPreview";

const SHIFT_MS = 450;
const PAGE_ASPECT_RATIO = 1123 / 794;

const Page = forwardRef<HTMLDivElement, { src: string; pageNumber: number }>(
  ({ src, pageNumber }, ref) => (
    <div ref={ref} className="bg-white w-full h-full relative">
      <img src={src} alt={`Strona ${pageNumber}`} className="w-full h-full object-contain" />
    </div>
  )
);
Page.displayName = "Page";

export default function PreviewFlipbook() {
  const spreads = useProjectStore((s) => s.spreads);
  const [open, setOpen] = useState(false);
  const [pages, setPages] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  // indeks lewej strony aktualnego widoku: 0 = zamknięta książka od przodu
  const [currentPage, setCurrentPage] = useState(0);
  // przy otwieraniu zamkniętej książki najpierw przesuwamy ją na miejsce, dopiero potem przerzucamy kartkę
  const [forceOpen, setForceOpen] = useState(false);
  const busy = useRef(false);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const flipBookRef = useRef<any>(null);

  const [pageSize, setPageSize] = useState({ width: 350, height: 350 * PAGE_ASPECT_RATIO });

  useEffect(() => {
    const calcSize = () => {
      const maxHeight = window.innerHeight * 0.75;
      const maxWidthForSpread = window.innerWidth * 0.8;

      const heightFromWidth = maxWidthForSpread / 2 / PAGE_ASPECT_RATIO;
      const height = Math.min(maxHeight, heightFromWidth);
      const width = height / PAGE_ASPECT_RATIO;

      setPageSize({ width, height });
    };

    calcSize();
    window.addEventListener("resize", calcSize);
    return () => window.removeEventListener("resize", calcSize);
  }, []);

  const lastIndex = pages.length - 1;
  const showsFrontCover = currentPage === 0;
  const showsBackCover = pages.length > 1 && currentPage >= lastIndex;
  // zamknięta książka leży na środku: okładka przednia (po prawej) i tylna (po lewej) są przesunięte do środka
  const shiftX = forceOpen ? 0 : showsFrontCover ? -pageSize.width / 2 : showsBackCover ? pageSize.width / 2 : 0;

  const leftIndex = currentPage % 2 === 1 ? currentPage : currentPage - 1;
  const viewLabel = showsFrontCover
    ? "Okładka przednia"
    : showsBackCover
      ? "Okładka tylna"
      : `Strony ${leftIndex + 1}–${leftIndex + 2} z ${pages.length}`;

  const go = (dir: 1 | -1) => {
    if (busy.current) return;
    const api = flipBookRef.current?.pageFlip();
    if (!api) return;
    const flip = () => (dir === 1 ? api.flipNext() : api.flipPrev());

    const leavingClosed = (dir === 1 && showsFrontCover) || (dir === -1 && showsBackCover);
    if (!leavingClosed) {
      flip();
      return;
    }
    busy.current = true;
    setForceOpen(true);
    setTimeout(() => {
      flip();
      busy.current = false;
    }, SHIFT_MS);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const handleOpenChange = async (nextOpen: boolean) => {
    setOpen(nextOpen);
    if (!nextOpen) return;

    setLoading(true);
    setPages([]);
    try {
      const rendered = await renderAllPages(spreads, (done, total) =>
        setProgress(Math.round((done / total) * 100))
      );
      setPages(rendered);
      setCurrentPage(0);
      setForceOpen(false);
    } catch (err) {
      console.error(err);
      toast.error(err instanceof Error ? err.message : "Błąd podczas generowania podglądu");
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <Button variant="outline" size="sm" onClick={() => handleOpenChange(true)}>
        <BookOpen size={14} className="mr-2" />
        Podgląd
      </Button>

      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          className="!max-w-none flex flex-col items-center gap-3 p-6"
          style={{
            width: pageSize.width * 2 + 160,
            maxWidth: "95vw",
          }}
        >
          {loading && (
            <div
              className="flex flex-col items-center justify-center gap-3"
              style={{ width: pageSize.width * 2, height: pageSize.height }}
            >
              <Loader2 className="animate-spin" size={24} />
              <span className="text-sm text-muted-foreground">
                Renderuję podgląd... {progress}%
              </span>
            </div>
          )}

          {!loading && pages.length > 0 && (
            <>
              <div className="flex items-center gap-3">
                <Button variant="outline" size="icon" onClick={() => go(-1)}>
                  <ChevronLeft size={16} />
                </Button>

                <div
                  style={{
                    width: pageSize.width * 2,
                    height: pageSize.height,
                    transform: `translateX(${shiftX}px)`,
                    transition: `transform ${SHIFT_MS}ms ease`,
                  }}
                >
                  {/* @ts-expect-error react-pageflip nie ma pełnych typów dla dzieci */}
                  <HTMLFlipBook
                    ref={flipBookRef}
                    width={pageSize.width}
                    height={pageSize.height}
                    size="fixed"
                    showCover={true}
                    startPage={0}
                    usePortrait={false}
                    drawShadow={false}
                    maxShadowOpacity={0}
                    useMouseEvents={false}
                    className="mx-auto"
                    // eslint-disable-next-line @typescript-eslint/no-explicit-any
                    onFlip={(e: any) => {
                      setCurrentPage(Number(e.data) || 0);
                      setForceOpen(false);
                    }}
                  >
                    {pages.map((src, i) => (
                      <Page key={i} src={src} pageNumber={i + 1} />
                    ))}
                  </HTMLFlipBook>
                </div>

                <Button variant="outline" size="icon" onClick={() => go(1)}>
                  <ChevronRight size={16} />
                </Button>
              </div>

              <span className="text-xs text-muted-foreground">{viewLabel}</span>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}