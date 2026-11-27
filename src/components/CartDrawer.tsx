"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useCart } from "./CartContext";
import { PieceArt } from "./Art.tsx";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

export function CartDrawer() {
  const { lines, open, setOpen, remove, totalNgn, lastAddedId } = useCart();

  // Close on Escape, so keyboard users are not trapped in the drawer.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, setOpen]);

  return (
    <>
      <div className="drawer-scrim" data-open={open} onClick={() => setOpen(false)} aria-hidden="true" />
      <aside className="drawer" data-open={open} aria-label="Your bag" aria-hidden={!open} inert={!open}>
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ fontSize: "var(--text-xl)" }}>Your bag</h2>
          <button className="btn btn--ghost" onClick={() => setOpen(false)}>
            Keep shopping
          </button>
        </header>

        {lines.length === 0 ? (
          <p style={{ color: "var(--ink-soft)" }}>Your bag is empty. Pick a piece or a set and it lands here.</p>
        ) : (
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", alignContent: "start", gap: "0.6rem", overflow: "auto", flex: 1 }}>
            {lines.map((line) => (
              <li
                key={line.id}
                className={line.id === lastAddedId ? "drawer__row--new" : undefined}
                style={{ display: "flex", gap: "0.8rem", alignItems: "center", padding: "0.7rem", borderRadius: "var(--radius)" }}
              >
                <span className="drawer__thumb" aria-hidden="true">
                  <PieceArt src={line.imageUrl} name={line.name} colour={line.colour ?? ""} alt="" />
                </span>
                <span style={{ flex: 1 }}>
                  <strong style={{ display: "block" }}>{line.name}</strong>
                  <span style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)", fontVariantNumeric: "tabular-nums" }}>
                    {naira.format(line.priceNgn)}
                  </span>
                </span>
                <button className="btn btn--ghost" onClick={() => remove(line.id)} aria-label={`Remove ${line.name}`}>
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}

        <footer style={{ display: "grid", gap: "0.8rem", borderTop: "1px solid var(--line)", paddingTop: "1rem" }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 600 }}>
            <span>Total</span>
            <span style={{ fontVariantNumeric: "tabular-nums" }}>{naira.format(totalNgn)}</span>
          </div>
          {lines.length === 0 ? (
            <button className="btn" disabled style={{ opacity: 0.5 }}>
              Continue to checkout
            </button>
          ) : (
            <Link href="/checkout" className="btn" onClick={() => setOpen(false)} style={{ textAlign: "center", textDecoration: "none" }}>
              Continue to checkout
            </Link>
          )}
        </footer>
      </aside>
    </>
  );
}
