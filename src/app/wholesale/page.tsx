import Link from "next/link";
import { currentWholesaler } from "../../lib/customerSession.ts";
import { listBundles } from "../../lib/bundleStore.ts";
import { WholesaleOrderForm } from "../../components/WholesaleOrderForm.tsx";
import { logOutWholesaler } from "./actions.ts";
import { SiteHeader } from "../../components/SiteHeader.tsx";

export const dynamic = "force-dynamic";

export default async function WholesalePage() {
  const account = await currentWholesaler();

  return (
    <>
    <SiteHeader />
    <main className="container page wholesale-page">
      <header className="page__head page__head--split">
        <div>
          <h1 className="page__title">Wholesale</h1>
          <p className="page__lede">Buy in bundles at wholesale prices. Every order is at least 12 pieces.</p>
        </div>
        {account && (
          <form action={logOutWholesaler}><button className="btn btn--ghost" type="submit">Sign out</button></form>
        )}
      </header>

      {!account && (
        <section className="panel wholesale-intro">
          <p>Wholesale prices are for shops and resellers. Apply once, and we&apos;ll confirm your account before you order.</p>
          <div style={{ display: "flex", gap: "0.7rem", flexWrap: "wrap" }}>
            <Link href="/wholesale/signup" className="btn">Apply for a wholesale account</Link>
            <Link href="/wholesale/login" className="btn btn--ghost">I already have an account</Link>
          </div>
        </section>
      )}

      {account && account.status === "pending" && (
        <section className="panel" role="status">
          <h2 className="panel__title">Your application is with us</h2>
          <p className="panel__text">We will message you on WhatsApp and email once your account is approved.</p>
        </section>
      )}

      {account && account.status === "rejected" && (
        <section className="empty-state" role="status">
          <p>We are not able to open a wholesale account right now. You can still shop the retail pieces.</p>
          <a href="/#pieces" className="btn">See the pieces</a>
        </section>
      )}

      {account && account.status === "approved" && (
        <WholesaleOrderForm
          bundles={(await listBundles()).map((b) => ({ id: b.id, name: b.name, pieces: b.pieces, pricePerBundleNgn: b.pricePerBundleNgn, inStock: b.inStock, description: b.description }))}
        />
      )}
    </main>
    </>
  );
}
