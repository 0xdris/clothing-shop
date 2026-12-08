import { AuthShell } from "../../../components/AuthShell.tsx";
import { WholesaleLoginForm } from "../../../components/wholesale/WholesaleAuthForms.tsx";

export default function WholesaleLogin() {
  return (
    <AuthShell
      eyebrow="Wholesale"
      title="Sign in"
      lede="Order bundles at wholesale prices once your account is approved."
      alt={<>New to wholesale? <a href="/wholesale/signup">Apply for an account</a>. Shopping for yourself? <a href="/account/login">Retail sign in</a>.</>}
    >
      <WholesaleLoginForm />
    </AuthShell>
  );
}
