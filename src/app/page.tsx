import { ProductCard } from "../components/ProductCard.tsx";
import { SetCard, type SetPiece } from "../components/SetCard.tsx";
import { PieceArt } from "../components/Art.tsx";
import { HeroSlideshow, type HeroSlide } from "../components/HeroSlideshow.tsx";
import { Countdown } from "../components/Countdown.tsx";
import { SiteHeader } from "../components/SiteHeader.tsx";
import { HERO_IMAGES } from "../data/seed.ts";
import { SITE } from "../config/site.ts";
import { listSets } from "../lib/setStore.ts";
import { listItems } from "../lib/itemStore.ts";
import { assignDeliveryDay, releaseTimeForUnpaidOrder } from "../lib/cutoffs.ts";
import type { ReactNode } from "react";
import type { Category, Item } from "../lib/types.ts";

// Stock and the countdown change by the second, so render on every request.
export const dynamic = "force-dynamic";

// The four category tiles. Each groups the catalogue's categories it covers.
// The shop has no filtered view yet, so every tile leads to the pieces grid.
const CATEGORY_TILES: { label: string; categories: Category[] }[] = [
  { label: "Shirts", categories: ["shirts"] },
  { label: "Jeans and joggers", categories: ["jeans", "joggers"] },
  { label: "Tees and sweats", categories: ["t-shirts", "sweatshirts"] },
  { label: "Caps and undies", categories: ["caps", "undies"] },
];

const lagosDay = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", ...opts }).format(d);

const delay = (ms: number) => ({ ["--delay" as string]: `${ms}ms` });

export default async function Home() {
  const now = new Date();
  const cutoff = releaseTimeForUnpaidOrder(now);
  const delivery = assignDeliveryDay(now);
  const deliveryLabel = `${lagosDay(delivery, { weekday: "long" })}'s delivery, ${lagosDay(delivery, { day: "numeric", month: "long" })}`;

  // Archived pieces are off the shop. Sold pieces stay, so shoppers see what has gone.
  const allItems = await listItems();
  const byId = new Map(allItems.map((i) => [i.id, i]));
  const pieces = allItems.filter((i) => i.status !== "archived");
  const available = pieces.filter((i) => i.status === "available");

  // Grid: one featured piece leads, the rest keep catalogue order.
  const featured = available.find((i) => i.imageUrls[0]) ?? available[0];
  const gridPieces = featured ? [featured, ...pieces.filter((i) => i.id !== featured.id)] : pieces;

  // Hero slideshow: up to five pieces with a photo, in the same order as the pieces grid.
  // Pieces without a photo are skipped (no colour panels here). If no piece has a photo
  // yet, the lifestyle photo stands in on its own.
  const heroSlides: HeroSlide[] = gridPieces
    .filter((i) => i.imageUrls[0])
    .slice(0, 5)
    .map((i) => ({ src: i.imageUrls[0], name: i.name }));
  if (heroSlides.length === 0 && HERO_IMAGES[0]) heroSlides.push({ src: HERO_IMAGES[0], name: "" });

  // Each tile shows a real photo from its categories, preferring pieces still for sale.
  // With no photo it falls back to a piece's colour panel, or a plain panel if empty.
  const tiles = CATEGORY_TILES.map((tile) => {
    const inTile = pieces.filter((i) => tile.categories.includes(i.category));
    const withPhoto = (list: Item[]) => list.find((i) => i.imageUrls[0]);
    const piece = withPhoto(inTile.filter((i) => i.status === "available")) ?? withPhoto(inTile) ?? inTile[0];
    return { ...tile, piece };
  });

  const sets = (await listSets()).map((set) => ({
    set: { id: set.id, name: set.name, setPriceNgn: set.setPriceNgn, description: set.description ?? "" },
    pieces: set.itemIds
      .map((id) => byId.get(id))
      .filter((x): x is Item => Boolean(x))
      .map<SetPiece>((x) => ({
        id: x.id,
        name: x.name,
        colour: x.colour,
        size: x.size,
        priceNgn: x.singlePriceNgn,
        imageUrl: x.imageUrls[0],
        available: x.status === "available",
        description: x.description,
      })),
  }));
  const featureSets = sets.slice(0, 2);
  const moreSets = sets.slice(2);

  // Trending: the seller's picks first, then the newest pieces still for sale, up to four.
  // Only available pieces qualify. The store adds new pieces at the end, so reversing
  // it puts the newest first.
  const trendingPieces = [
    ...available.filter((i) => i.trending),
    ...[...available].reverse().filter((i) => !i.trending),
  ].slice(0, 4);

  const [wedCutoff, satCutoff] = SITE.paymentCutoffs;

  return (
    <>
      <SiteHeader />

      <main>
        <section className="hero" aria-labelledby="hero-title">
          {/* If a photo fails, that slide is simply ivory behind the type. */}
          {heroSlides.length > 0 && <HeroSlideshow slides={heroSlides} className="reveal" style={delay(0)} />}
          <div className="container hero__copy">
            <h1 id="hero-title" className="hero__title reveal" style={delay(120)}>
              Yours until someone else pays.
            </h1>
            <div className="hero__foot">
              <p className="hero__lede reveal" style={delay(260)}>
                Every piece here exists once. Pay by bank transfer before the cutoff and it&apos;s yours.
              </p>
              <div className="hero__actions reveal" style={delay(360)}>
                <a href="#pieces" className="btn btn--lg">Shop the pieces</a>
                <a href="#sets" className="text-link">See the sets<span aria-hidden="true" className="arrow">→</span></a>
              </div>
              <div className="reveal" style={delay(460)}>
                <Countdown cutoffIso={cutoff.toISOString()} deliveryLabel={deliveryLabel} />
              </div>
            </div>
          </div>
        </section>

        <section className="trust" aria-label="How we sell">
          <ul className="container trust__list">
            <li>
              <TruckIcon />
              <span>Delivery on {SITE.deliveryDays.map((d) => `${d}s`).join(" and ")}</span>
            </li>
            <li>
              <BankIcon />
              <span>Bank transfer, confirmed by hand</span>
            </li>
            <li>
              <OneIcon />
              <span>Every piece is one-of-one</span>
            </li>
            <li>
              <ChatIcon />
              <span>Updates on WhatsApp and email</span>
            </li>
          </ul>
        </section>

        <section className="container section" aria-labelledby="categories-title">
          <div className="section__head">
            <h2 id="categories-title" className="display">Shop by kind</h2>
          </div>
          <ul className="tiles">
            {tiles.map(({ label, piece }) => (
              <li key={label}>
                <a href="#pieces" className="tile">
                  <span className="tile__media" aria-hidden="true">
                    {piece ? (
                      <PieceArt src={piece.imageUrls[0]} name={piece.name} colour={piece.colour} alt="" />
                    ) : (
                      <span className="tile__panel" />
                    )}
                  </span>
                  <span className="tile__label">
                    {label}
                    <span aria-hidden="true" className="arrow">→</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </section>

        <section id="sets" className="container section" aria-labelledby="sets-title">
          <div className="section__head">
            <h2 id="sets-title" className="display">Sets, built to wear together</h2>
            <p>Each set is a few one-of-one pieces at one price. Open a set to see every piece and what you save.</p>
          </div>
          {sets.length > 0 ? (
            <>
              <div className="set-features">
                {featureSets.map(({ set, pieces: setPieces }, i) => (
                  <SetCard key={set.id} set={set} pieces={setPieces} index={i} variant="feature" />
                ))}
              </div>
              {moreSets.length > 0 && (
                <div className="sets-grid sets-grid--more">
                  {moreSets.map(({ set, pieces: setPieces }, i) => (
                    <SetCard key={set.id} set={set} pieces={setPieces} index={i} />
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="empty-state">
              <p>No sets right now. Every piece can still be bought on its own.</p>
              <a href="#pieces" className="btn">See the pieces</a>
            </div>
          )}
        </section>

        {/* Hidden entirely when nothing is in stock, so there's never an empty heading. */}
        {trendingPieces.length > 0 && (
          <section id="trending" className="container section" aria-labelledby="trending-title">
            <div className="section__head">
              <h2 id="trending-title" className="display">Trending</h2>
              <p>Our picks and the newest arrivals. Each one is still the only one, so don&apos;t wait.</p>
            </div>
            <div className="grid grid--editorial grid--trending">
              {trendingPieces.map((item, i) => (
                <ProductCard key={item.id} item={item} index={i} />
              ))}
            </div>
          </section>
        )}

        <section id="pieces" className="container section" aria-labelledby="pieces-title">
          <div className="section__head">
            <h2 id="pieces-title" className="display">The pieces</h2>
            <p>One of each. Add what you want to your bag, then pay before the cutoff to keep it.</p>
          </div>
          {gridPieces.length > 0 ? (
            <div className="grid grid--editorial">
              {gridPieces.map((item, i) => (
                <ProductCard key={item.id} item={item} index={i} />
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <p>Everything has sold for now. New pieces go up before each delivery day.</p>
              <a href="/wholesale" className="btn">Order wholesale</a>
            </div>
          )}
        </section>

        <section id="how-it-works" className="process" aria-labelledby="process-title">
          <div className="container">
            <div className="section__head">
              <h2 id="process-title" className="display">How it works</h2>
            </div>
            <ol className="process__steps">
              <li>
                <h3>Choose</h3>
                <p>Add the pieces you want to your bag and place your order. An order doesn&apos;t hold a piece until it&apos;s paid.</p>
              </li>
              <li>
                <h3>Pay by transfer</h3>
                <p>
                  Send a bank transfer before the cutoff: {wedCutoff.day} {wedCutoff.time} for {wedCutoff.forDelivery}, {satCutoff.day} {satCutoff.time} for {satCutoff.forDelivery}, {SITE.timezoneLabel}. We check every payment by hand, and the first confirmed payment wins the piece.
                </p>
              </li>
              <li>
                <h3>Collect on delivery day</h3>
                <p>Your order goes out on the next {SITE.deliveryDays.join(" or ")}. Unpaid orders are released at the cutoff and the pieces go back on sale.</p>
              </li>
            </ol>
          </div>
        </section>
      </main>
    </>
  );
}

// Small line icons for the trust strip. Decorative: the text beside each says it all.
function Icon({ children }: { children: ReactNode }) {
  return (
    <svg className="trust__icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {children}
    </svg>
  );
}

const TruckIcon = () => (
  <Icon>
    <path d="M2.5 6.5h11v9h-11z" />
    <path d="M13.5 9.5h4l3 3v3h-7" />
    <circle cx="6.5" cy="17.5" r="1.75" />
    <circle cx="17" cy="17.5" r="1.75" />
  </Icon>
);

const BankIcon = () => (
  <Icon>
    <path d="M3 9.5 12 4l9 5.5" />
    <path d="M5 10v7M9.5 10v7M14.5 10v7M19 10v7" />
    <path d="M3 20h18" />
  </Icon>
);

const OneIcon = () => (
  <Icon>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M10.5 9.5 12.5 8v8" />
  </Icon>
);

const ChatIcon = () => (
  <Icon>
    <path d="M4 5.5h16v10H9.5L5 19.5v-4H4z" />
    <path d="M8 10.5h8" />
  </Icon>
);
