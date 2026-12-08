"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "./CartContext";
import { PieceArt } from "./Art.tsx";
import { sizeLabel } from "./ProductCard.tsx";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

// Plain values from the server. The browser never reads the stock store, so it
// can't show a stale or wrong picture of what's for sale.
export interface SetPiece {
  id: string;
  name: string;
  colour: string;
  size: string;
  priceNgn: number;
  imageUrl?: string;
  available: boolean;
  description: string;
}

export interface SetSummary {
  id: string;
  name: string;
  setPriceNgn: number;
  description: string;
}

export function SetCard({ set, pieces, index, variant = "tile" }: { set: SetSummary; pieces: SetPiece[]; index: number; variant?: "tile" | "feature" }) {
  const [open, setOpen] = useState(false);
  const titleId = `set-${set.id}-title`;

  if (variant === "feature") {
    // The lead photo: the first piece that has one, otherwise the first piece's colour panel.
    const lead = pieces.find((p) => p.imageUrl) ?? pieces[0];
    return (
      <>
        <article className="set-feature" aria-labelledby={titleId}>
          <div className="set-feature__media">
            {lead && <PieceArt src={lead.imageUrl} name={lead.name} colour={lead.colour} alt="" />}
          </div>
          <div className="set-feature__body">
            <p className="set-feature__count">{pieces.length} pieces, one price</p>
            <h3 className="set-feature__name" id={titleId}>{set.name}</h3>
            <p className="set-feature__price">{naira.format(set.setPriceNgn)}</p>
            {set.description && <p className="set-feature__desc">{set.description}</p>}
            <ul className="set-feature__pieces">
              {pieces.map((p) => (
                <li key={p.id}>
                  <span>
                    <strong>{p.name}</strong>
                    <span className="card__meta">{p.colour}, {sizeLabel(p.size).toLowerCase()}</span>
                  </span>
                  <span className="set-feature__piece-price">
                    {p.available ? naira.format(p.priceNgn) : <span className="pill pill--sold">Sold</span>}
                  </span>
                </li>
              ))}
            </ul>
            <button type="button" className="btn" onClick={() => setOpen(true)} aria-haspopup="dialog">
              See the set<span className="visually-hidden">: {set.name}</span>
            </button>
          </div>
        </article>
        <SetDialog set={set} pieces={pieces} open={open} onClose={() => setOpen(false)} />
      </>
    );
  }

  return (
    <>
      <article className="setcard">
        <button
          type="button"
          className="setcard__button"
          onClick={() => setOpen(true)}
          aria-haspopup="dialog"
        >
          <span className="setcard__swatches" aria-hidden="true" data-count={Math.min(pieces.length, 3)}>
            {pieces.slice(0, 3).map((p, i) => (
              <span key={p.id} className="swatch" style={{ ["--i" as string]: i }}>
                <PieceArt src={p.imageUrl} name={p.name} colour={p.colour} alt="" />
              </span>
            ))}
          </span>
          <span className="setcard__body">
            <span className="setcard__name" id={titleId}>{set.name}</span>
            <span className="card__meta">{pieces.length} pieces, bought together</span>
            {/* Two lines here; the full text is in the set window. */}
            {set.description && <span className="setcard__desc">{set.description}</span>}
            <span className="card__price">{naira.format(set.setPriceNgn)}</span>
            <span className="setcard__cta">See what's in it<span className="visually-hidden">: {set.name}</span></span>
          </span>
        </button>
      </article>
      <SetDialog set={set} pieces={pieces} open={open} onClose={() => setOpen(false)} />
    </>
  );
}

function SetDialog({ set, pieces, open, onClose }: { set: SetSummary; pieces: SetPiece[]; open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { add, lines } = useCart();
  const singleTotal = pieces.reduce((sum, p) => sum + p.priceNgn, 0);
  const saving = singleTotal - set.setPriceNgn;
  const allAvailable = pieces.every((p) => p.available);
  const inBag = lines.some((l) => l.id === `set:${set.id}`);
  const titleId = `set-dialog-${set.id}`;
  const lead = pieces.find((p) => p.imageUrl) ?? pieces[0];

  // Open and close the native dialog from React state, the same way PieceDialog does.
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const addSet = () => {
    add({ id: `set:${set.id}`, name: set.name, priceNgn: set.setPriceNgn, imageUrl: pieces[0]?.imageUrl, colour: pieces[0]?.colour });
    ref.current?.close();
  };

  return (
    <dialog
      ref={ref}
      className="piece-dialog set-dialog"
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        // A click on the backdrop (outside the panel) closes the dialog.
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      <div className="piece-dialog__form set-dialog__layout">
        {/* The lead photo: the first piece that has one, otherwise the first piece's colour. */}
        <div className="set-dialog__media" aria-hidden="true">
          {lead && <PieceArt src={lead.imageUrl} name={lead.name} colour={lead.colour} alt="" />}
        </div>

        <div className="set-dialog__body">
          <header className="set-dialog__head">
            <div>
              <h2 id={titleId} className="set-dialog__title">{set.name}</h2>
              <p className="set-dialog__price">{naira.format(set.setPriceNgn)}</p>
              {set.description && <p className="set-dialog__desc">{set.description}</p>}
              <p className="card__meta" style={{ marginTop: "0.35rem" }}>
                {pieces.length} one-of-one pieces. Buy them together for one price.
              </p>
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={() => ref.current?.close()}>
              Close<span className="visually-hidden"> {set.name}</span>
            </button>
          </header>

          <ul className="set-dialog__list">
            {pieces.map((p) => (
              <li key={p.id} className="set-dialog__row">
                <span className="set-dialog__thumb">
                  <PieceArt src={p.imageUrl} name={p.name} colour={p.colour} size={p.size} alt="" />
                </span>
                <span className="set-dialog__info">
                  <strong>{p.name}</strong>
                  <span className="card__meta">{p.colour}</span>
                  <span className="card__meta">{sizeLabel(p.size)}</span>
                  {p.description && <span className="set-dialog__piece-desc">{p.description}</span>}
                </span>
                <span className="set-dialog__price-each">
                  {p.available ? naira.format(p.priceNgn) : <span className="pill pill--sold">Sold</span>}
                </span>
              </li>
            ))}
          </ul>

          <dl className="set-dialog__sum">
            <div><dt>Bought one by one</dt><dd>{naira.format(singleTotal)}</dd></div>
            <div><dt>Set price</dt><dd><strong>{naira.format(set.setPriceNgn)}</strong></dd></div>
            {saving > 0 && <div className="set-dialog__saving"><dt>You save</dt><dd>{naira.format(saving)}</dd></div>}
          </dl>

          {allAvailable ? (
            <button type="button" className="btn btn--lg btn--block" onClick={addSet}>
              {inBag ? "Already in your bag. Open bag" : "Add set to bag"}
            </button>
          ) : (
            <p role="status" className="card__note">
              A piece in this set has sold, so the set can't be bought. The rest are still in the shop on their own.
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
