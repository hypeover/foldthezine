import type { Metadata } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const font = Bricolage_Grotesque({
  subsets: ["latin", "latin-ext"], // latin-ext = polskie znaki
});

export const metadata: Metadata = {
  title: "FoldTheZine",
  description: "Zrób własnego zina ze zdjęć",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pl">
      <body className={`${font.className} antialiased`}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
