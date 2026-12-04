import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Metatecht | Built Environment Ecosystem",
    template: "%s | Metatecht",
  },
  description:
    "Metatecht connects architecture, engineering, construction, development, and supply professionals in one international platform.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-background text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
