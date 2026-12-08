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
        <header className="drawer__head">
          <h2 className="drawer__title">Your bag</h2>
          <button className="btn btn--ghost" onClick={() => setOpen(false)}>
            Keep shopping
          </button>
        </header>

        {lines.length === 0 ? (
          <div className="empty-state drawer__empty">
            <p>Your bag is empty. Pick a piece or a set and it lands here.</p>
            <a href="/#pieces" className="btn" onClick={() => setOpen(false)}>See the pieces</a>
          </div>
        ) : (
          <>
            <ul className="drawer__list">
              {lines.map((line) => (
                <li key={line.id} className={`drawer__row${line.id === lastAddedId ? " drawer__row--new" : ""}`}>
                  <span className="drawer__thumb" aria-hidden="true">
                    <PieceArt src={line.imageUrl} name={line.name} colour={line.colour ?? ""} alt="" />
                  </span>
                  <span className="drawer__info">
                    <strong>{line.name}</strong>
                    <span className="drawer__price">{naira.format(line.priceNgn)}</span>
                  </span>
                  <button className="btn btn--ghost btn--sm" onClick={() => remove(line.id)} aria-label={`Remove ${line.name}`}>
                    Remove
                  </button>
                </li>
              ))}
            </ul>

            <footer className="drawer__foot">
              <div className="drawer__total">
                <span>Total</span>
                <span className="drawer__total-amount">{naira.format(totalNgn)}</span>
              </div>
              <p className="drawer__note">Pay by bank transfer after you check out. Nothing is held until it&apos;s paid.</p>
              <Link href="/checkout" className="btn btn--lg btn--block" onClick={() => setOpen(false)}>
                Checkout
              </Link>
            </footer>
          </>
        )}
      </aside>
    </>
  );
}
