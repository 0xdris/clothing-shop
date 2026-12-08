"use client";

import { useEffect, useRef, useState } from "react";
import { useCart } from "./CartContext";

// Opens the bag from the header. The count is part of the accessible name.
// When the count goes up, the count pulses once so the change is noticed.
export function BagButton() {
  const { lines, setOpen } = useCart();
  const count = lines.length;
  const previous = useRef(count);
  const [pulse, setPulse] = useState(0);

  useEffect(() => {
    if (count > previous.current) setPulse((p) => p + 1);
    previous.current = count;
  }, [count]);

  return (
    <button type="button" className="bag-button" onClick={() => setOpen(true)}>
      Bag
      {/* A new key restarts the animation on every add. */}
      <span
        key={pulse}
        className={`bag-button__count${pulse > 0 ? " is-pulsing" : ""}`}
        aria-hidden={count === 0}
      >
        {count}
      </span>
      <span className="visually-hidden">{count === 1 ? " piece" : " pieces"}</span>
    </button>
  );
}
