import { CheckoutForm } from "../../components/CheckoutForm.tsx";
import { SiteHeader } from "../../components/SiteHeader.tsx";
import { currentRetailCustomer } from "../../lib/retailSession.ts";

// Depends on who is signed in, so render per request.
export const dynamic = "force-dynamic";

export default async function CheckoutPage() {
  // Guests check out exactly as before. Signed-in customers get their details filled in.
  const customer = await currentRetailCustomer();

  return (
    <>
      <SiteHeader />
      <main className="container page">
        <header className="page__head">
          <h1 className="page__title">Checkout</h1>
          <p className="page__lede">
            Tell us who you are and where to deliver. Next you&apos;ll see how to pay and which day your order arrives.
          </p>
          {customer ? (
            <p className="page__aside">
              Signed in as {customer.name}. We&apos;ve filled in your details; change anything for this order.
            </p>
          ) : (
            <p className="page__aside">
              No account needed. Have one? <a href="/account/login?next=/checkout">Sign in</a> to fill this in for you.
            </p>
          )}
        </header>
        <CheckoutForm
          defaults={customer ? { fullName: customer.name, phone: customer.phone, deliveryAddress: customer.defaultAddress } : undefined}
        />
      </main>
    </>
  );
}
