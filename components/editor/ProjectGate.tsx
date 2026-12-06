"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { restoreProject } from "@/lib/restore";

// jedno wczytanie na załadowanie strony (React Strict Mode odpala efekty dwa razy)
let restoring: Promise<void> | null = null;

export default function ProjectGate({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    restoring ??= restoreProject();

    restoring
      .catch((err) => {
        console.error(err);
        toast.error("Nie udało się wczytać zapisanego projektu");
      })
      .finally(() => setReady(true));
  }, []);

  if (!ready) {
    return (
      <div className="flex h-dvh items-center justify-center">
        <Loader2 className="animate-spin" size={24} />
      </div>
    );
  }

  return <>{children}</>;
}
