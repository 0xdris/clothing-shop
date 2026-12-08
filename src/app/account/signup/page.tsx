import { redirect } from "next/navigation";
import { currentRetailCustomer } from "../../../lib/retailSession.ts";
import { AuthShell } from "../../../components/AuthShell.tsx";
import { RetailSignupForm } from "../../../components/account/AccountForms.tsx";

export const dynamic = "force-dynamic";

export default async function RetailSignup() {
  if (await currentRetailCustomer()) redirect("/account");

  return (
    <AuthShell
      title="Create an account"
      lede="Keep track of your orders and skip typing your details at checkout. It's optional: you can always check out as a guest."
      alt={<>Already have one? <a href="/account/login">Sign in</a>. Buying for a shop? <a href="/wholesale/signup">Apply for wholesale</a>.</>}
    >
      <RetailSignupForm />
    </AuthShell>
  );
}
