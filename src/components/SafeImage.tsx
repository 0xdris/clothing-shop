"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";

// An <img> that swaps itself for `fallback` if the photo fails, so a broken photo never
// shows a broken-image icon or its alt text in a box.
//
// Two cases are covered:
// - The photo fails after the page is interactive: onError fires.
// - The photo failed before React attached its handlers: onError never fires for it, so
//   on mount we check whether the browser finished loading it with no pixels.
// Until the script runs, CSS in globals.css (.safe-img::after) paints over a broken image.
export function SafeImage({ src, alt, className, style, fallback, loading, fetchPriority }: {
  src: string;
  alt: string;
  className?: string;
  style?: CSSProperties;
  fallback: ReactNode;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
}) {
  // Remembers which address failed, so a new address automatically gets a fresh try.
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const ref = useRef<HTMLImageElement>(null);

  // The fallback hides a failure from shoppers, which is the point, but it also hides it
  // from whoever is building the shop. In development, say which photo failed and why
  // that usually happens.
  const fail = (how: string) => {
    if (process.env.NODE_ENV !== "production") {
      console.warn(
        `[SafeImage] Photo didn't load (${how}), showing the fallback instead: ${src}\n` +
          "If every photo from one site fails, check for an ad blocker, privacy extension, " +
          "tracking protection or network filter blocking that site. Open the address above in a new tab to test.",
      );
    }
    setFailedSrc(src);
  };

  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0) fail("failed before the page was interactive");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);

  if (failedSrc === src) return <>{fallback}</>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={src} alt={alt} className={`safe-img ${className ?? ""}`} style={style} loading={loading} fetchPriority={fetchPriority} onError={() => fail("load error")} />;
}
