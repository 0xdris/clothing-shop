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
          <section className="site-footer__about" aria-label={`About ${shopName}`}>
            <p className="site-footer__brand">{shopName}</p>
            <p>One-of-one pieces, sold to the first person who pays. When a piece sells, it&apos;s gone for good.</p>
          </section>

          <nav aria-labelledby="footer-links">
            <h2 id="footer-links" className="site-footer__heading">Shop</h2>
            <ul>
              <li><a href="/#pieces">Shop</a></li>
              <li><a href="/#sets">Sets</a></li>
              <li><a href="/wholesale">Wholesale</a></li>
              <li><a href="/account/login">Sign in</a></li>
            </ul>
          </nav>

          <section aria-labelledby="footer-delivery">
            <h2 id="footer-delivery" className="site-footer__heading">Delivery</h2>
            <p>We deliver on {days}. Pay by bank transfer before the cutoff:</p>
            <ul className="site-footer__cutoffs">
              {paymentCutoffs.map((c) => (
                <li key={c.forDelivery}>
                  {c.day} {c.time} for {c.forDelivery}
                </li>
              ))}
            </ul>
            <p className="site-footer__small">All times are {timezoneLabel}.</p>
          </section>

          <section aria-labelledby="footer-contact">
            <h2 id="footer-contact" className="site-footer__heading">Contact</h2>
            {hasContact && (
              <ul className="site-footer__contact">
                {whatsappNumber && <li><a href={whatsappLink(whatsappNumber)} rel="noopener">WhatsApp {whatsappNumber}</a></li>}
                {email && <li><a href={`mailto:${email}`}>{email}</a></li>}
                {instagramHandle && <li><a href={`https://instagram.com/${instagramHandle}`} rel="noopener">Instagram @{instagramHandle}</a></li>}
              </ul>
            )}
            <p>Returns and exchanges are handled on WhatsApp. Have your order code ready.</p>
          </section>
        </div>

        <p className="site-footer__legal">© {lagosYear()} {shopName}. All rights reserved.</p>
      </div>
    </footer>
  );
}
