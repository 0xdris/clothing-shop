// Core domain types. Kept in one file so the admin, the shop and the monthly
// report all agree on what an item, set, bundle and order look like.

export type Category =
  | "shirts"
  | "t-shirts"
  | "jeans"
  | "joggers"
  | "shorts"
  | "pants"
  | "sweatshirts"
  | "caps"
  | "undies";

// Each physical item is one of a kind, so it is never "2 in stock".
// Sold and archived items are kept (never deleted) for the monthly records.
export type ItemStatus = "available" | "sold" | "archived";

export interface Item {
  id: string;
  name: string;
  brand: string;
  category: Category;
  colour: string;
  size: string;
  singlePriceNgn: number; // price when bought alone (retail)
  imageUrls: string[];
  status: ItemStatus;
  soldInOrderCode?: string; // links the archived item to the order that sold it
  trending: boolean; // seller's pick for the Trending section; false unless she ticks it
  description: string; // shown under "Details" on the piece; empty means none yet
}

// Retail sets are built by the admin and have a fixed price.
// They are a fixed group of specific items, not a customer-built combo.
export interface RetailSet {
  id: string;
  name: string;
  itemIds: string[];
  setPriceNgn: number;
  archived: boolean;
  // Shown on the set card and in the set window. Optional because sets are also built
  // as plain objects (for example in tests); missing means no description yet.
  description?: string;
}

// Wholesale bundles are generic clothing bundles priced for approved wholesalers.
// The admin picks the actual pieces by hand, so they are not tied to items.
export interface WholesaleBundle {
  id: string;
  name: string;
  pieces: number;
  pricePerBundleNgn: number;
  inStock: boolean; // admin toggles this when she uploads or sells the goods
  description: string; // what goes into the bundle; empty means none yet
  archived?: boolean; // taken off the wholesale page; missing means live
}

export type CustomerType = "retail" | "wholesale";

export type OrderStatus =
  | "pending" // placed, waiting for payment
  | "payment_reported" // customer clicked "I've paid", admin has not confirmed
  | "paid" // admin confirmed the transfer
  | "shipped"
  | "released" // unpaid by cutoff, items returned to stock
  | "cancelled";

export interface Order {
  code: string; // e.g. "ORD-20931", generated on the server
  customerType: CustomerType;
  customerName: string;
  phone: string;
  deliveryAddress: string;
  placedAt: string; // ISO timestamp
  status: OrderStatus;
  itemIds: string[];
  itemNames?: string[]; // piece names when the order was placed, so later edits don't rewrite past records
  totalNgn: number; // stored when the order is placed; later price edits never change it
  deliveryDay?: string; // ISO timestamp of the delivery day this order is assigned to
  paidAt?: string; // set when the seller confirms the transfer
  bundleLines?: { bundleId: string; quantity: number }[]; // wholesale orders only
  accountId?: string; // wholesale account that placed the order
  releaseAt?: string; // when an unpaid order is released
}

// A sale of one piece. Outside sales (made off the app and recorded with "Mark as sold") are
// stored here so the monthly file matches everything she sells. Sales paid through the app
// stay on their order and do not get a second record. Records are never deleted: an undo
// sets `undone` so the books still show what happened.
export type SaleSource = "outside" | "order";

export interface SaleRecord {
  id: string;
  pieceId: string;
  pieceName: string; // snapshot at the time of sale
  colour: string; // snapshot
  size: string; // snapshot
  priceNgn: number; // what she actually received, entered by the admin
  soldAt: string; // ISO timestamp
  source: SaleSource;
  orderCode?: string; // outside sales only, when the admin entered one
  recordedBy: string; // admin name
  recordedById: string; // admin id, so a renamed or same-named account can't undo someone else's sale
  undone: boolean;
  undoneAt?: string;
  undoneBy?: string;
}
