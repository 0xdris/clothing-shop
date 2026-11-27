// The site footer. A server component; every detail comes from src/config/site.ts.
import { SITE, whatsappLink } from "../config/site.ts";

// The copyright year as it is in Lagos, so it changes at midnight Lagos time on 1 January.
const lagosYear = () => new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", year: "numeric" }).format(new Date());

export function SiteFooter() {
  const { shopName, whatsappNumber, email, instagramHandle, deliveryDays, paymentCutoffs, timezoneLabel } = SITE;
  const days = deliveryDays.join(" and ");
  const hasContact = Boolean(whatsappNumber || email || instagramHandle);

  return (
    <footer className="site-footer">
      <div className="container">
        <div className="site-footer__grid">
          <section className="site-footer__about" aria-labelledby="footer-about">
            <h2 id="footer-about" className="site-footer__brand">{shopName}</h2>
            <p>One-of-one pieces. When one sells, it&apos;s gone for good. Pay first and it&apos;s yours.</p>
            {hasContact && (
              <ul className="site-footer__contact">
                {whatsappNumber && <li><a href={whatsappLink(whatsappNumber)} rel="noopener">WhatsApp {whatsappNumber}</a></li>}
                {email && <li><a href={`mailto:${email}`}>{email}</a></li>}
                {instagramHandle && <li><a href={`https://instagram.com/${instagramHandle}`} rel="noopener">Instagram @{instagramHandle}</a></li>}
              </ul>
            )}
          </section>

          <nav aria-labelledby="footer-shop">
            <h2 id="footer-shop" className="site-footer__heading">Shop</h2>
            <ul>
              <li><a href="/#pieces">Pieces</a></li>
              <li><a href="/#sets">Sets</a></li>
              <li><a href="/wholesale">Wholesale</a></li>
            </ul>
          </nav>

          <nav aria-labelledby="footer-account">
            <h2 id="footer-account" className="site-footer__heading">Account</h2>
            <ul>
              <li><a href="/account/login">Sign in</a></li>
              <li><a href="/wholesale/login">Wholesale sign in</a></li>
              <li><a href="/wholesale/signup">Apply for wholesale</a></li>
            </ul>
          </nav>

          <nav aria-labelledby="footer-help">
            <h2 id="footer-help" className="site-footer__heading">Help</h2>
            <ul>
              <li><a href="#how-it-works">How paying and delivery work</a></li>
              <li><a href="#returns">Returns and exchanges</a></li>
            </ul>
          </nav>
        </div>

        <div className="site-footer__help">
          <section id="how-it-works" aria-labelledby="how-it-works-title" tabIndex={-1}>
            <h2 id="how-it-works-title" className="site-footer__heading">How paying and delivery work</h2>
            <p>We deliver on {days}. Pay by bank transfer before the cutoff for the delivery you want:</p>
            <ul className="site-footer__cutoffs">
              {paymentCutoffs.map((c) => (
                <li key={c.forDelivery}>
                  For {c.forDelivery}, pay by {c.day} at {c.time}, {timezoneLabel}.
                </li>
              ))}
            </ul>
            <p>Each piece exists once, so the first confirmed payment wins it. Placing an order doesn&apos;t hold a piece. If an order is still unpaid at its cutoff, it&apos;s released and the pieces go back on sale. Orders placed after a cutoff go out on the next delivery day.</p>
          </section>

          <section id="returns" aria-labelledby="returns-title" tabIndex={-1}>
            <h2 id="returns-title" className="site-footer__heading">Returns and exchanges</h2>
            <p>
              We handle returns and exchanges directly on WhatsApp.
              {whatsappNumber ? <> Message <a href={whatsappLink(whatsappNumber)} rel="noopener">{whatsappNumber}</a> with your order code.</> : " Have your order code ready when you message."}
            </p>
          </section>
        </div>

        <p className="site-footer__legal">© {lagosYear()} {shopName}. All rights reserved.</p>
      </div>
    </footer>
  );
}
