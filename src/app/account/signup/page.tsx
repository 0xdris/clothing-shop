import { redirect } from "next/navigation";
import { currentRetailCustomer } from "../../../lib/retailSession.ts";
import { RetailSignupForm } from "../../../components/account/AccountForms.tsx";

export const dynamic = "force-dynamic";

export default async function RetailSignup() {
  if (await currentRetailCustomer()) redirect("/account");

  return (
    <main className="container account-auth">
      <h1 className="reveal">Create an account</h1>
      <p className="account-auth__lede reveal" style={{ ["--delay" as string]: "60ms" }}>
        Keep track of your orders and skip typing your details at checkout. It&apos;s optional: you can always check out as a guest.
      </p>
      <div className="reveal" style={{ ["--delay" as string]: "120ms" }}>
        <RetailSignupForm />
      </div>
      <p className="account-auth__alt">
        Already have one? <a href="/account/login">Sign in</a>. Buying for a shop? <a href="/wholesale/signup">Apply for wholesale</a>.
      </p>
    </main>
  );
}
