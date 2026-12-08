import type { OrderStatus } from "../../lib/types.ts";

// What each order status means to the seller, in words, with a colour that backs up
// the words but never replaces them.
export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: "Waiting for transfer",
  payment_reported: "Check transfer",
  paid: "Paid",
  shipped: "Shipped",
  released: "Released",
  cancelled: "Cancelled",
};

const TONE: Record<OrderStatus, string> = {
  pending: "",
  payment_reported: "pill--attention",
  paid: "pill--done",
  shipped: "pill--done",
  released: "pill--muted",
  cancelled: "pill--muted",
};

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`pill ${TONE[status]}`}>{ORDER_STATUS_LABEL[status] ?? status}</span>;
}
