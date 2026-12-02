import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "dermAI — Akıllı Akne Analizi ve Kişiselleştirilmiş Cilt Koçu",
  description:
    "MediaPipe Face Mesh, OpenCV CLAHE, LAB kızarıklık ölçümü ve YOLOv8 tabanlı eğitim amaçlı akıllı akne analizi ve kişiselleştirilmiş cilt bakım koçu.",
  applicationName: "dermAI",
  icons: {
    icon: "/icon.svg",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#0F172A",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="tr">
      <body className="min-h-screen antialiased selection:bg-tealmed-100 selection:text-navy-900">
        {children}
      </body>
    </html>
  );
}
