import { redirect } from "next/navigation";
import { currentRetailCustomer } from "../../../lib/retailSession.ts";
import { AuthShell } from "../../../components/AuthShell.tsx";
import { RetailLoginForm } from "../../../components/account/AccountForms.tsx";

export const dynamic = "force-dynamic";

export default async function RetailLogin({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  if (await currentRetailCustomer()) redirect("/account");
  const { next, signedOut } = await searchParams;

  return (
    <AuthShell
      title="Sign in"
      lede="See your orders and check out faster. You can always check out as a guest instead."
      alt={<>New here? <a href="/account/signup">Create an account</a>. Buying for a shop? <a href="/wholesale/login">Wholesale sign in</a>.</>}
    >
      {signedOut && <p className="notice" role="status">You&apos;re signed out.</p>}
      <RetailLoginForm next={next} />
    </AuthShell>
  );
}
