"use client";

import { useCart } from "./CartContext";

// Opens the bag from the header. The count is part of the accessible name.
export function BagButton() {
  const { lines, setOpen } = useCart();
  return (
    <button type="button" className="bag-button" onClick={() => setOpen(true)}>
      Bag
      <span className="bag-button__count" aria-hidden={lines.length === 0}>{lines.length}</span>
      <span className="visually-hidden">{lines.length === 1 ? " piece" : " pieces"}</span>
    </button>
  );
}
