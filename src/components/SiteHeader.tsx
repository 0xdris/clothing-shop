// The storefront header. A server component: it reads the session cookies through
// currentWholesaler() and currentRetailCustomer(), so the session code stays out of
// the client bundle.
import { currentWholesaler } from "../lib/customerSession.ts";
import { currentRetailCustomer } from "../lib/retailSession.ts";
import { SITE } from "../config/site.ts";
import { HeaderMenu } from "./HeaderMenu.tsx";
import { BagButton } from "./BagButton.tsx";

export async function SiteHeader() {
  const account = await currentWholesaler();
  const customer = await currentRetailCustomer();

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <a href="/" className="site-header__brand">{SITE.shopName}</a>
        <HeaderMenu>
          <nav aria-label="Main" className="site-header__nav">
            <a href="/#pieces">Pieces</a>
            <a href="/#sets">Sets</a>
            <a href="/wholesale">{account ? "Wholesale account" : "Wholesale"}</a>
          </nav>
          {/* Retail accounts are optional (guest checkout always works). Wholesale accounts are separate. */}
          <nav aria-label="Account" className="site-header__account">
            {customer ? <a href="/account">Account</a> : <a href="/account/login">Sign in</a>}
          </nav>
        </HeaderMenu>
        <BagButton />
      </div>
    </header>
  );
}
