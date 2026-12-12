import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

/** Tipografía propia; se genera con tools/tipografia/build.py. */
const maniobra = localFont({
  src: "../fonts/Maniobra.woff2",
  variable: "--font-maniobra",
  display: "block",
});

export const metadata: Metadata = {
  title: "La Maniobra · Entrenador IA",
  description: "Detección de postura, corrección y calificación de ejercicios de calistenia",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es"
      className={`${geistSans.variable} ${geistMono.variable} ${maniobra.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
