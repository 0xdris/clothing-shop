import { redirect } from "next/navigation";
import { currentRetailCustomer } from "../../../lib/retailSession.ts";
import { RetailLoginForm } from "../../../components/account/AccountForms.tsx";

export const dynamic = "force-dynamic";

export default async function RetailLogin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (await currentRetailCustomer()) redirect("/account");
  const { next, signedOut } = await searchParams;

  return (
    <main className="container account-auth">
      <h1 className="reveal">Sign in</h1>
      <p className="account-auth__lede reveal" style={{ ["--delay" as string]: "60ms" }}>
        See your orders and check out faster. You can always check out as a guest instead.
      </p>
      {signedOut && <p className="notice" role="status">You&apos;re signed out.</p>}
      <div className="reveal" style={{ ["--delay" as string]: "120ms" }}>
        <RetailLoginForm next={next} />
      </div>
      <p className="account-auth__alt">
        New here? <a href="/account/signup">Create an account</a>. Buying for a shop? <a href="/wholesale/login">Wholesale sign in</a>.
      </p>
    </main>
  );
}
