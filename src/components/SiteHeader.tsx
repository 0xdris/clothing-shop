// The storefront header. A server component: it reads the wholesale session cookie
// through currentWholesaler(), so the session code stays out of the client bundle.
import { currentWholesaler } from "../lib/customerSession.ts";
import { currentRetailCustomer } from "../lib/retailSession.ts";
import { SITE } from "../config/site.ts";
import { HeaderMenu } from "./HeaderMenu.tsx";
import { BagButton } from "./BagButton.tsx";

export async function SiteHeader() {
  const account = await currentWholesaler();
  const customer = await currentRetailCustomer();

  return (
    <header className="container site-header">
      <a href="/" className="site-header__brand">{SITE.shopName}</a>
      <HeaderMenu>
        <nav aria-label="Main" className="site-header__nav">
          <a href="/#pieces">Pieces</a>
          <a href="/#sets">Sets</a>
          <a href="/wholesale">Wholesale</a>
        </nav>
        {/* Retail accounts are optional (guest checkout always works). Wholesale accounts are separate. */}
        <nav aria-label="Accounts" className="site-header__account">
          {customer ? <a href="/account">My account</a> : <a href="/account/login">Sign in</a>}
          {account ? (
            <a href="/wholesale">My wholesale account</a>
          ) : (
            <>
              <a href="/wholesale/login">Wholesale sign in</a>
              <a href="/wholesale/signup" className="site-header__apply">Apply for wholesale</a>
            </>
          )}
        </nav>
      </HeaderMenu>
      <BagButton />
    </header>
  );
}
