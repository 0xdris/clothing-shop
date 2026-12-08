"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { SafeImage } from "./SafeImage.tsx";

// The hero's photo: up to five catalogue photos that crossfade every six seconds.
// The server chooses the photos; this file only decides which one is showing.
//
// - The first photo is preloaded. The rest are added once the page has loaded.
// - It pauses while the pointer is over the hero or the tab is hidden.
// - With reduced motion it never advances on its own and the photo doesn't drift;
//   the dots and arrow keys still change it.
// - The photos are hidden from screen readers, so a change is never announced.

export interface HeroSlide {
  src: string;
  name: string;
}

const INTERVAL_MS = 6000;

export function HeroSlideshow({ slides, className, style }: {
  slides: HeroSlide[];
  className?: string;
  style?: CSSProperties;
}) {
  const count = slides.length;
  const multi = count > 1;
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [restLoaded, setRestLoaded] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [tabHidden, setTabHidden] = useState(false);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Lazy-load the other photos: they are only added once the page itself has loaded.
  useEffect(() => {
    if (!multi) return;
    if (document.readyState === "complete") {
      setRestLoaded(true);
      return;
    }
    const onLoad = () => setRestLoaded(true);
    window.addEventListener("load", onLoad, { once: true });
    return () => window.removeEventListener("load", onLoad);
  }, [multi]);

  // Pause while the pointer is anywhere over the hero, not just the photo.
  useEffect(() => {
    if (!multi) return;
    const hero = ref.current?.closest(".hero") ?? ref.current;
    if (!hero) return;
    const enter = () => setHovered(true);
    const leave = () => setHovered(false);
    hero.addEventListener("pointerenter", enter);
    hero.addEventListener("pointerleave", leave);
    return () => {
      hero.removeEventListener("pointerenter", enter);
      hero.removeEventListener("pointerleave", leave);
    };
  }, [multi]);

  useEffect(() => {
    const update = () => setTabHidden(document.hidden);
    update();
    document.addEventListener("visibilitychange", update);
    return () => document.removeEventListener("visibilitychange", update);
  }, []);

  // One timer per slide. Any change (a new slide, a pause ending) starts a fresh six
  // seconds. It waits for the other photos, so it never fades to an empty frame.
  const paused = hovered || tabHidden;
  useEffect(() => {
    if (!multi || reduced || paused || !restLoaded) return;
    const t = setTimeout(() => setActive((a) => (a + 1) % count), INTERVAL_MS);
    return () => clearTimeout(t);
  }, [multi, reduced, paused, restLoaded, active, count]);

  // Arrow keys work only while the slideshow (or one of its dots) has focus.
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!multi) return;
    if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      const step = e.key === "ArrowRight" ? 1 : -1;
      setActive((a) => (a + step + count) % count);
    }
  };

  const photos = (
    <div className="hero__slides" aria-hidden="true">
      {/* React moves this link into the document head, so the first photo loads early. */}
      {slides[0] && <link rel="preload" as="image" href={slides[0].src} fetchPriority="high" />}
      {slides.map((slide, i) =>
        // The first photo is always there; the others join after page load, or at
        // once if someone picks one before then.
        i === 0 || restLoaded || i === active ? (
          <div key={`${i}-${slide.src}`} className={`hero__slide${i === active ? " is-active" : ""}`}>
            <SafeImage
              src={slide.src}
              alt={slide.name}
              fallback={null}
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : undefined}
            />
          </div>
        ) : null,
      )}
    </div>
  );

  if (!multi) {
    return (
      <div ref={ref} className={`hero__media ${className ?? ""}`} style={style} aria-hidden="true">
        {photos}
      </div>
    );
  }

  return (
    <div
      ref={ref}
      className={`hero__media ${className ?? ""}`}
      style={style}
      role="region"
      aria-roledescription="slideshow"
      aria-label="Featured pieces"
      tabIndex={0}
      onKeyDown={onKeyDown}
      data-paused={paused}
    >
      {photos}
      <div className="hero__dots" role="group" aria-label="Choose a piece">
        {slides.map((slide, i) => (
          <button
            key={`${i}-${slide.src}`}
            type="button"
            className="hero__dot"
            aria-label={`Show ${slide.name}`}
            aria-current={i === active ? "true" : undefined}
            onClick={() => setActive(i)}
          />
        ))}
      </div>
    </div>
  );
}
