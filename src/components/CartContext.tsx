"use client";

// Cart state lives in the browser only. Nothing is reserved until an order is placed
// and paid, which matches the rule that the first confirmed payment wins.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";

export interface CartLine {
  id: string;
  name: string;
  priceNgn: number;
  imageUrl?: string;
  colour?: string; // drives the colour panel when there is no photo
}

interface CartValue {
  lines: CartLine[];
  open: boolean;
  lastAddedId: string | null;
  add: (line: CartLine) => void;
  remove: (id: string) => void;
  clear: () => void;
  setOpen: (open: boolean) => void;
  totalNgn: number;
}

const CartContext = createContext<CartValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [lastAddedId, setLastAddedId] = useState<string | null>(null);

  // Items are one of a kind, so adding the same piece twice is ignored.
  const add = useCallback((line: CartLine) => {
    setLines((prev) => (prev.some((l) => l.id === line.id) ? prev : [...prev, line]));
    setLastAddedId(line.id);
    setOpen(true);
  }, []);

  const remove = useCallback((id: string) => {
    setLines((prev) => prev.filter((l) => l.id !== id));
  }, []);

  const clear = useCallback(() => setLines([]), []);

  const value = useMemo<CartValue>(
    () => ({
      lines,
      open,
      lastAddedId,
      add,
      remove,
      clear,
      setOpen,
      totalNgn: lines.reduce((sum, l) => sum + l.priceNgn, 0),
    }),
    [lines, open, lastAddedId, add, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
