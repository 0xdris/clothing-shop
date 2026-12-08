import { notFound, redirect } from "next/navigation";
import { currentRetailCustomer, guestOrderCodes } from "../../../lib/retailSession.ts";
import { canViewOrder } from "../../../lib/retailCustomers.ts";
import { SaveDetailsCard } from "../../../components/account/AccountForms.tsx";
import { getOrder } from "../../../lib/orderStore.ts";
import { releaseTimeForUnpaidOrder, assignDeliveryDay } from "../../../lib/cutoffs.ts";
import { BANK_DETAILS, BANK_DETAILS_READY } from "../../../config/bank.ts";
import { getBundle } from "../../../lib/bundleStore.ts";
import { getItems } from "../../../lib/itemStore.ts";
import { SiteHeader } from "../../../components/SiteHeader.tsx";
import { reportPayment } from "../../actions.ts";

// Read the live order every time, so the status is never stale.
export const dynamic = "force-dynamic";

const naira = new Intl.NumberFormat("en-NG", { style: "currency", currency: "NGN", maximumFractionDigits: 0 });
const lagos = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", ...opts }).format(d);

export default async function OrderPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const order = await getOrder(code);
  if (!order) notFound();
  const bundleNames = new Map(
    await Promise.all((order.bundleLines ?? []).map(async (l) => [l.bundleId, (await getBundle(l.bundleId))?.name] as const)),
  );

  // An order on a retail account is only shown to that signed-in account. Signed out:
  // ask them to sign in. Signed in as someone else: answer as if the order doesn't
  // exist, so codes can't be used to probe other people's orders.
  const viewer = await currentRetailCustomer();
  if (!canViewOrder(order, { retailAccountId: viewer?.id ?? null })) {
    if (!viewer) redirect(`/account/login?next=${encodeURIComponent(`/orders/${order.code}`)}`);
    notFound();
  }

  // Offer to save details only to the guest whose browser placed this order.
  const offerAccount =
    order.customerType === "retail" && !order.accountId && !viewer && (await guestOrderCodes()).includes(order.code);

  const placed = new Date(order.placedAt);
  const deliveryDay = assignDeliveryDay(placed);
  const cutoff = releaseTimeForUnpaidOrder(placed);
  const pay = order.status === "pending";
  const reported = order.status === "payment_reported";

  // Piece names as they were when the order was placed; older orders look them up.
  const items = order.itemNames ? null : await getItems(order.itemIds);
  const pieceNames = order.itemIds.map((id, i) => order.itemNames?.[i] ?? items?.get(id)?.name ?? "A piece");

  const cutoffTime = lagos(cutoff, { hour: "numeric", minute: "2-digit" });
  const cutoffDate = lagos(cutoff, { weekday: "long", day: "numeric", month: "long" });

  return (
    <>
      <SiteHeader />
      <main className="container page order-page">
        <header className="page__head reveal">
          <p className="page__eyebrow">Order {order.code}</p>
          <h1 className="page__title">
            {reported ? "We are checking your transfer." : "Pay to lock in your pieces."}
          </h1>
        </header>

        <section className="order-card reveal" style={{ ["--delay" as string]: "100ms" }} aria-label={`Order ${order.code} summary`}>
          <div className="order-card__row order-card__code">
            <span>Order code</span>
            <strong>{order.code}</strong>
          </div>

          <div className="order-card__section">
            <h2 className="order-card__heading">In this order</h2>
            <ul className="order-card__items">
              {pieceNames.map((name, i) => (
                <li key={`${order.itemIds[i]}-${i}`}>{name}</li>
              ))}
              {(order.bundleLines ?? []).map((l) => (
                <li key={l.bundleId}>{l.quantity} × {bundleNames.get(l.bundleId) ?? l.bundleId}</li>
              ))}
            </ul>
            <div className="order-card__row order-card__total">
              <span>Total</span>
              <strong>{naira.format(order.totalNgn)}</strong>
            </div>
          </div>

          <div className="order-card__section">
            <h2 className="order-card__heading">Pay by bank transfer</h2>
            {BANK_DETAILS_READY ? (
              <>
                <dl className="order-card__bank">
                  <dt>Bank</dt><dd>{BANK_DETAILS.bankName}</dd>
                  <dt>Account name</dt><dd>{BANK_DETAILS.accountName}</dd>
                  <dt>Account number</dt><dd className="order-card__number">{BANK_DETAILS.accountNumber}</dd>
                  <dt>Reference</dt><dd>{order.code}</dd>
                </dl>
                <p className="order-card__note">
                  Put {order.code} in the transfer narration so we can match your payment fast.
                </p>
              </>
            ) : (
              <p role="status" className="order-card__note">
                Our bank details aren&apos;t set up yet, so please don&apos;t send money. Keep your order code, {order.code}, and check this page again.
              </p>
            )}
          </div>

          <div className="order-card__section">
            <h2 className="order-card__heading">Delivery</h2>
            <p>
              Delivery day: <strong>{lagos(deliveryDay, { weekday: "long", day: "numeric", month: "long" })}</strong>.
            </p>
            <p className="order-card__note">
              Pay by {cutoffTime} on {cutoffDate}, Lagos time. If we haven&apos;t received it by then, the pieces go back on sale for the next person.
            </p>
          </div>

          {pay && BANK_DETAILS_READY && (
            <form className="order-card__action" action={reportPayment.bind(null, order.code)}>
              <button className="btn btn--lg btn--block" type="submit">I've paid</button>
            </form>
          )}
          {reported && (
            <p className="order-card__action order-card__note" role="status">
              Thanks. We will confirm once the transfer lands, and message you on WhatsApp and email.
            </p>
          )}
        </section>

        {/* Offered after the payment details, never before the order is placed. */}
        {offerAccount && <SaveDetailsCard code={order.code} />}
        {viewer && order.accountId === viewer.id && (
          <p className="page__aside">
            This order is on your account. <a href="/account">See all your orders</a>.
          </p>
        )}
      </main>
    </>
  );
}
