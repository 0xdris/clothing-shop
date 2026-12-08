import type { ReactNode } from "react";
import "./globals.css";
import { CartProvider } from "../components/CartContext.tsx";
import { CartDrawer } from "../components/CartDrawer.tsx";
import { SiteFooter } from "../components/SiteFooter.tsx";

export const metadata = {
  title: "Shop",
  description: "One-of-one pieces, delivered Wednesdays and Saturdays.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en-NG">
      <head>
        {/* Loaded as a stylesheet so the build does not need to reach Google at compile time. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Familjen+Grotesk:wght@400;500;600;700&family=Instrument+Serif&display=swap"
        />
      </head>
      <body>
        <CartProvider>
          {children}
          <SiteFooter />
          <CartDrawer />
        </CartProvider>
      </body>
    </html>
  );
}
