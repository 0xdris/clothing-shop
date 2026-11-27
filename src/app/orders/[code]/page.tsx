import { notFound, redirect } from "next/navigation";
import { currentRetailCustomer, guestOrderCodes } from "../../../lib/retailSession.ts";
import { canViewOrder } from "../../../lib/retailCustomers.ts";
import { SaveDetailsCard } from "../../../components/account/AccountForms.tsx";
import { getOrder } from "../../../lib/orderStore.ts";
import { releaseTimeForUnpaidOrder, assignDeliveryDay } from "../../../lib/cutoffs.ts";
import { BANK_DETAILS, BANK_DETAILS_READY } from "../../../config/bank.ts";
import { getBundle } from "../../../lib/bundleStore.ts";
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

  return (
    <main className="container" style={{ paddingBlock: "3rem 5rem", display: "grid", gap: "2rem", maxWidth: "640px" }}>
      <header className="reveal">
        <p style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>Order {order.code}</p>
        <h1 style={{ fontSize: "var(--text-xl)", marginTop: "0.4rem" }}>
          {reported ? "We are checking your transfer." : "Pay to lock in your pieces."}
        </h1>
      </header>

      <section className="reveal" style={{ ["--delay" as string]: "100ms", background: "var(--paper)", padding: "1.4rem", borderRadius: "var(--radius-lg)", border: "1px solid var(--line)", display: "grid", gap: "0.7rem" }}>
        <p>Your total is <strong style={{ fontVariantNumeric: "tabular-nums" }}>{naira.format(order.totalNgn)}</strong>.</p>
        {BANK_DETAILS_READY ? (
          <>
            <dl style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "0.35rem 1rem", margin: 0 }}>
              <dt style={{ color: "var(--ink-soft)" }}>Bank</dt><dd style={{ margin: 0 }}>{BANK_DETAILS.bankName}</dd>
              <dt style={{ color: "var(--ink-soft)" }}>Account name</dt><dd style={{ margin: 0 }}>{BANK_DETAILS.accountName}</dd>
              <dt style={{ color: "var(--ink-soft)" }}>Account number</dt><dd style={{ margin: 0, fontVariantNumeric: "tabular-nums" }}>{BANK_DETAILS.accountNumber}</dd>
              <dt style={{ color: "var(--ink-soft)" }}>Reference</dt><dd style={{ margin: 0 }}>{order.code}</dd>
            </dl>
            <p style={{ color: "var(--ink-soft)", fontSize: "var(--text-sm)" }}>
              Put {order.code} in the transfer narration so we can match your payment fast.
            </p>
          </>
        ) : (
          <p role="status" style={{ color: "var(--ink-soft)" }}>
            Our bank details aren&apos;t set up yet, so please don&apos;t send money. Keep your order code, {order.code}, and check this page again.
          </p>
        )}
      </section>

      <section className="reveal" style={{ ["--delay" as string]: "180ms", display: "grid", gap: "0.4rem" }}>
        <p>
          Delivery: <strong>{lagos(deliveryDay, { weekday: "long", day: "numeric", month: "long" })}</strong>
        </p>
        <p style={{ color: "var(--ink-soft)" }}>
          Pay by {lagos(cutoff, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" })}.
          Miss that and the pieces go back on sale for the next person.
        </p>
      </section>

      {order.bundleLines && order.bundleLines.length > 0 && (
        <section className="reveal panel" style={{ display: "grid", gap: "0.4rem" }}>
          <h2 style={{ fontSize: "var(--text-lg)" }}>Bundles in this order</h2>
          <ul style={{ margin: 0, paddingLeft: "1.1rem" }}>
            {order.bundleLines.map((l) => (
              <li key={l.bundleId}>{l.quantity} × {bundleNames.get(l.bundleId) ?? l.bundleId}</li>
            ))}
          </ul>
        </section>
      )}

      {pay && BANK_DETAILS_READY && (
        <form className="reveal" style={{ ["--delay" as string]: "260ms" }} action={reportPayment.bind(null, order.code)}>
          <button className="btn" type="submit">I've paid</button>
        </form>
      )}
      {reported && (
        <p className="reveal" role="status" style={{ color: "var(--ink-soft)" }}>
          Thanks. We will confirm once the transfer lands, and message you on WhatsApp and email.
        </p>
      )}

      {/* Offered after the payment details, never before the order is placed. */}
      {offerAccount && <SaveDetailsCard code={order.code} />}
      {viewer && order.accountId === viewer.id && (
        <p className="reveal" style={{ color: "var(--ink-soft)", ["--delay" as string]: "320ms" }}>
          This order is on your account. <a href="/account">See all your orders</a>.
        </p>
      )}
    </main>
  );
}
