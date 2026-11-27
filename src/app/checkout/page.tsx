import { CheckoutForm } from "../../components/CheckoutForm.tsx";
import { currentRetailCustomer } from "../../lib/retailSession.ts";

// Depends on who is signed in, so render per request.
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  // Guests check out exactly as before. Signed-in customers get their details filled in.
  const customer = await currentRetailCustomer();

  return (
    <main className="container" style={{ paddingBlock: "3rem 5rem" }}>
      <h1 style={{ fontSize: "var(--text-xl)", marginBottom: "0.6rem" }}>Checkout</h1>
      <p style={{ color: "var(--ink-soft)", marginBottom: customer ? "0.6rem" : "2rem" }}>
        Tell us who you are and where to deliver. Next you&apos;ll see how to pay and which day your order arrives.
      </p>
      {customer ? (
        <p style={{ color: "var(--ink-soft)", marginBottom: "2rem", fontSize: "var(--text-sm)" }}>
          Signed in as {customer.name}. We&apos;ve filled in your details; change anything for this order.
        </p>
      ) : (
        <p style={{ color: "var(--ink-soft)", marginBottom: "2rem", fontSize: "var(--text-sm)" }}>
          No account needed. Have one? <a href="/account/login?next=/checkout">Sign in</a> to fill this in for you.
        </p>
      )}
      <CheckoutForm
        defaults={customer ? { fullName: customer.name, phone: customer.phone, deliveryAddress: customer.defaultAddress } : undefined}
      />
    </main>
  );
}
