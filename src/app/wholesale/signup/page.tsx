import { AuthShell } from "../../../components/AuthShell.tsx";
import { WholesaleSignupForm } from "../../../components/wholesale/WholesaleAuthForms.tsx";

export default function WholesaleSignup() {
  return (
    <AuthShell
      eyebrow="Wholesale"
      title="Apply for an account"
      lede="We check each application before opening wholesale prices."
      alt={<>Already applied? <a href="/wholesale/login">Sign in</a>.</>}
    >
      <WholesaleSignupForm />
    </AuthShell>
  );
}
