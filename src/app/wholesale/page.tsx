import Link from "next/link";
import { currentWholesaler } from "../../lib/customerSession.ts";
import { listBundles } from "../../lib/bundleStore.ts";
import { WholesaleOrderForm } from "../../components/WholesaleOrderForm.tsx";
import { logOutWholesaler } from "./actions.ts";

export const dynamic = "force-dynamic";

export default async function WholesalePage() {
  const account = await currentWholesaler();

  return (
    <main className="container" style={{ paddingBlock: "3rem 5rem", display: "grid", gap: "2rem" }}>
      <header style={{ display: "flex", justifyContent: "space-between", alignItems: "end", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "var(--text-xl)" }}>Wholesale</h1>
          <p style={{ color: "var(--ink-soft)", marginTop: "0.5rem" }}>Buy in bundles of 12 pieces at wholesale prices.</p>
        </div>
        {account && (
          <form action={logOutWholesaler}><button className="btn btn--ghost" type="submit">Sign out</button></form>
        )}
      </header>

      {!account && (
        <section className="panel" style={{ display: "grid", gap: "0.9rem", maxWidth: "560px" }}>
          <p>Wholesale prices are for shops and resellers. Apply once, and we&apos;ll confirm your account before you order.</p>
          <div style={{ display: "flex", gap: "0.7rem", flexWrap: "wrap" }}>
            <Link href="/wholesale/signup" className="btn">Apply for a wholesale account</Link>
            <Link href="/wholesale/login" className="btn btn--ghost">I already have an account</Link>
          </div>
        </section>
      )}

      {account && account.status === "pending" && (
        <section className="panel" role="status">
          <h2 style={{ fontSize: "var(--text-lg)" }}>Your application is with us</h2>
          <p style={{ color: "var(--ink-soft)", marginTop: "0.5rem" }}>We will message you on WhatsApp and email once your account is approved.</p>
        </section>
      )}

      {account && account.status === "rejected" && (
        <section className="panel" role="status">
          <p>We are not able to open a wholesale account right now. You can still shop the retail pieces.</p>
        </section>
      )}

      {account && account.status === "approved" && (
        <WholesaleOrderForm
          bundles={(await listBundles()).map((b) => ({ id: b.id, name: b.name, pieces: b.pieces, pricePerBundleNgn: b.pricePerBundleNgn, inStock: b.inStock, description: b.description }))}
        />
      )}
    </main>
  );
}
