import { redirect } from "next/navigation";
import { currentRetailCustomer, guestOrderCodes } from "../../lib/retailSession.ts";
import { linkableGuestOrders, listOrdersForAccount } from "../../lib/retailCustomers.ts";
import { getItems } from "../../lib/itemStore.ts";
import type { Item, OrderStatus } from "../../lib/types.ts";
import { linkEarlierOrders, logOutRetail } from "./actions.ts";
import { SiteHeader } from "../../components/SiteHeader.tsx";

// Always read live: orders change status, and this page depends on who is signed in.
export const dynamic = "force-dynamic";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const lagosDate = (iso: string) =>
  new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));

const STATUS: Record<OrderStatus, string> = {
  pending: "Waiting for payment",
  payment_reported: "Checking your transfer",
  paid: "Paid",
  shipped: "On its way",
  released: "Released, not paid in time",
  cancelled: "Cancelled",
};

// Names for the pieces in an order. Pieces never leave the item store (sold ones are
// kept for the records), so names stay available after sale.
function pieceNames(itemIds: string[], items: Map<string, Item>): string {
  return itemIds.map((id) => items.get(id)?.name ?? "A piece").join(", ");
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  // The server decides who this is. Nothing here trusts the browser.
  const account = await currentRetailCustomer();
  if (!account) redirect("/account/login");

  const params = await searchParams;
  const orders = await listOrdersForAccount(account.id);
  const earlier = await linkableGuestOrders(account, await guestOrderCodes());
  const items = await getItems(orders.flatMap((o) => o.itemIds));
  const linkedCount = Number(params.linked);
  const firstName = account.name.split(" ")[0];

  return (
    <>
    <SiteHeader />
    <main className="container account-page">
      <header className="account-page__head reveal">
        <div>
          <p className="account-page__eyebrow">Your account</p>
          <h1>Hello, {firstName}.</h1>
          <p className="account-page__lede">Your orders are below. Your name, phone and address fill in for you at checkout.</p>
        </div>
        <form action={logOutRetail}>
          <button className="btn btn--ghost" type="submit">Sign out</button>
        </form>
      </header>

      {params.saved && (
        <p className="notice reveal" role="status">Done. Order {params.saved} is saved to your account.</p>
      )}
      {params.welcome && !params.saved && (
        <p className="notice reveal" role="status">Your account is ready. Orders you place while signed in will show here.</p>
      )}
      {Number.isInteger(linkedCount) && params.linked !== undefined && (
        <p className="notice reveal" role="status">
          {linkedCount === 1 ? "1 earlier order is now on your account." : `${linkedCount} earlier orders are now on your account.`}
        </p>
      )}

      {earlier.length > 0 && (
        <section className="panel account-offer reveal" aria-labelledby="earlier-title">
          <h2 id="earlier-title">Add your earlier orders?</h2>
          <p>
            {earlier.length === 1 ? "1 order" : `${earlier.length} orders`} placed on this device used your phone number:{" "}
            {earlier.map((o) => o.code).join(", ")}. Add {earlier.length === 1 ? "it" : "them"} to your account to keep track here.
          </p>
          <form action={linkEarlierOrders}>
            <button className="btn" type="submit">Add {earlier.length === 1 ? "this order" : "these orders"}</button>
          </form>
        </section>
      )}

      <section aria-labelledby="orders-title" className="reveal" style={{ ["--delay" as string]: "80ms" }}>
        <h2 id="orders-title" className="account-page__h2">My orders</h2>
        {orders.length === 0 ? (
          <div className="empty-state">
            <p>No orders on your account yet. Orders you place while signed in show here.</p>
            <a href="/#pieces" className="btn">See the pieces</a>
          </div>
        ) : (
          <ul className="order-list">
            {orders.map((o) => (
              <li key={o.code} className="order-row">
                <div className="order-row__main">
                  <a href={`/orders/${o.code}`} className="order-row__code">Order {o.code}</a>
                  <span className="card__meta">Placed {lagosDate(o.placedAt)}</span>
                  <span className="order-row__pieces">{pieceNames(o.itemIds, items)}</span>
                </div>
                <div className="order-row__side">
                  <span className="order-row__total">{naira.format(o.totalNgn)}</span>
                  <span className={`status status--${o.status}`}>{STATUS[o.status]}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
    </>
  );
}
