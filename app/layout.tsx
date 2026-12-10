import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "3D Animated Bouquet of Lilies",
  description:
    "Procedural Three.js & GSAP 3D animated bouquet of blooming lilies.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="bg-black text-slate-50 antialiased">{children}</body>
    </html>
  );
}
