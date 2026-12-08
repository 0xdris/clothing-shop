"use client";

import { useEffect, useState } from "react";
import type { Item } from "../lib/types.ts";
import { useCart } from "./CartContext";
import { PieceArt } from "./Art.tsx";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });

// "Size M", but "One size" rather than "Size One size".
export const sizeLabel = (size: string) => (/^one size$/i.test(size) ? "One size" : `Size ${size}`);

// The server passes plain values, so the browser never reads the stock store.
export function ProductCard({ item, index, featured = false }: { item: Item; index: number; featured?: boolean }) {
  const { add, lines } = useCart();
  const [justAdded, setJustAdded] = useState(false);
  const sold = item.status !== "available";
  const inBag = lines.some((l) => l.id === item.id);

  // "Added" is a short confirmation, then the button settles into its in-bag state.
  useEffect(() => {
    if (!justAdded) return;
    const t = setTimeout(() => setJustAdded(false), 1400);
    return () => clearTimeout(t);
  }, [justAdded]);

  const onAdd = () => {
    add({ id: item.id, name: item.name, priceNgn: item.singlePriceNgn, imageUrl: item.imageUrls[0], colour: item.colour });
    setJustAdded(true);
  };

  return (
    <article
      className={`card${sold ? " card--sold" : ""}${featured ? " card--featured" : ""}`}
      // --delay staggers the Sold band's sweep across the grid.
      style={{ ["--delay" as string]: `${Math.min(index, 8) * 60}ms` }}
    >
      {!sold && <span className="stamp">1 of 1</span>}
      <div className="card__media">
        {sold && <span className="card__sold-label">Sold</span>}
        <PieceArt src={item.imageUrls[0]} name={item.name} colour={item.colour} size={item.size} />
      </div>
      <div className="card__body">
        <h3 className="card__name">{item.name}</h3>
        <span className="card__meta">{item.colour}</span>
        <span className="card__meta">{sizeLabel(item.size)}</span>
        <span className="card__price">{naira.format(item.singlePriceNgn)}</span>
        {item.description && (
          <details className="card__details">
            <summary>Details<span className="visually-hidden"> about {item.name}, {item.colour}</span></summary>
            <p>{item.description}</p>
          </details>
        )}
        {sold ? (
          <p className="card__note">Someone paid for this one first.</p>
        ) : (
          <button
            className={`btn card__add${justAdded ? " is-added" : ""}`}
            onClick={onAdd}
          >
            {justAdded ? "Added" : inBag ? "In your bag" : "Add to bag"}
            <span className="visually-hidden">: {item.name}, {item.colour}, {sizeLabel(item.size).toLowerCase()}</span>
          </button>
        )}
      </div>
    </article>
  );
}
