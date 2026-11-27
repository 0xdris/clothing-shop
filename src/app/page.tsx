import { ProductCard } from "../components/ProductCard.tsx";
import { SetCard, type SetPiece } from "../components/SetCard.tsx";
import { PieceArt } from "../components/Art.tsx";
import { SafeImage } from "../components/SafeImage.tsx";
import { Countdown } from "../components/Countdown.tsx";
import { SiteHeader } from "../components/SiteHeader.tsx";
import { CATEGORIES, HERO_IMAGES } from "../data/seed.ts";
import { listSets } from "../lib/setStore.ts";
import { listItems } from "../lib/itemStore.ts";
import { assignDeliveryDay, releaseTimeForUnpaidOrder } from "../lib/cutoffs.ts";
import type { Category, Item } from "../lib/types.ts";

// Stock and the countdown change by the second, so render on every request.
export const dynamic = "force-dynamic";

const CATEGORY_LABELS: Record<Category, string> = {
  shirts: "Shirts",
  "t-shirts": "T-shirts",
  jeans: "Jeans",
  joggers: "Joggers",
  shorts: "Shorts",
  pants: "Trousers",
  sweatshirts: "Hoodies and sweats",
  caps: "Caps and hats",
  undies: "Underwear",
};

const lagosDay = (d: Date, opts: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", ...opts }).format(d);

const hasPhoto = (i: Item) => (i.imageUrls[0] ? 1 : 0);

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

  // Hero: three pieces that can still be bought, photos first.
  const heroPieces = [...available].sort((a, b) => hasPhoto(b) - hasPhoto(a)).slice(0, 3);

  // Grid: one featured piece leads, the rest keep catalogue order.
  const featured = available.find((i) => i.imageUrls[0]) ?? available[0];
  const gridPieces = featured ? [featured, ...pieces.filter((i) => i.id !== featured.id)] : pieces;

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

  // Trending: the seller's picks first, then the newest pieces still for sale, up to four.
  // Only available pieces qualify. The store adds new pieces at the end, so reversing
  // it puts the newest first.
  const trendingPieces = [
    ...available.filter((i) => i.trending),
    ...[...available].reverse().filter((i) => !i.trending),
  ].slice(0, 4);

  const categoryLabels = CATEGORIES.map((c) => CATEGORY_LABELS[c]);

  return (
    <>
      <SiteHeader />

      <main>
        <section className="container hero">
          <div className="hero__copy">
            <h1 className="reveal" style={{ ["--delay" as string]: "0ms" }}>
              Yours until someone else pays.
            </h1>
            <p className="reveal" style={{ ["--delay" as string]: "120ms" }}>
              Every piece here exists once. Pay before the cutoff and it&apos;s yours. Miss it and it goes to the next person in line.
            </p>
            <div className="hero__actions reveal" style={{ ["--delay" as string]: "240ms" }}>
              <a href="#pieces" className="btn">See what&apos;s in</a>
              <a href="/wholesale" className="btn btn--ghost">Wholesale orders</a>
            </div>
            <div className="reveal" style={{ ["--delay" as string]: "340ms" }}>
              <Countdown cutoffIso={cutoff.toISOString()} deliveryLabel={deliveryLabel} />
            </div>
          </div>

          <div className="hero__stack" aria-hidden="true">
            {HERO_IMAGES[0] && (
              <div className="hero__backdrop reveal" style={{ ["--delay" as string]: "200ms" }}>
                {/* Decorative: if it fails, the backdrop simply drops out behind the cards. */}
                <SafeImage src={HERO_IMAGES[0]} alt="" fallback={null} />
              </div>
            )}
            {heroPieces.map((item, i) => (
              <figure
                key={item.id}
                className="hero__card reveal"
                style={{
                  ["--tilt" as string]: `${(i - 1) * 4}deg`,
                  ["--offset" as string]: `${6 + i * 15}%`,
                  ["--top" as string]: `${4 + i * 12}%`,
                  ["--delay" as string]: `${420 + i * 120}ms`,
                }}
              >
                <span className="stamp">1 of 1</span>
                <PieceArt src={item.imageUrls[0]} name={item.name} colour={item.colour} size={item.size} alt="" />
              </figure>
            ))}
          </div>
        </section>

        <section className="marquee" aria-label="What we stock">
          <div className="marquee__track">
            <ul className="marquee__list">
              {categoryLabels.map((label) => <li key={label}>{label}</li>)}
            </ul>
            {/* A second copy makes the loop seamless. It is hidden from screen readers. */}
            <ul className="marquee__list" aria-hidden="true">
              {categoryLabels.map((label) => <li key={label}>{label}</li>)}
            </ul>
          </div>
        </section>

        <section id="sets" className="container section">
          <div className="section__head">
            <h2>Sets, built to wear together</h2>
            <p>Each set is a few one-of-one pieces at one price. Open a set to see every piece and what you save.</p>
          </div>
          {sets.length > 0 ? (
            <div className="sets-grid">
              {sets.map(({ set, pieces: setPieces }, i) => (
                <SetCard key={set.id} set={set} pieces={setPieces} index={i} />
              ))}
            </div>
          ) : (
            <p className="empty">No sets right now. Every piece below can still be bought on its own.</p>
          )}
        </section>

        {/* Hidden entirely when nothing is in stock, so there's never an empty heading. */}
        {trendingPieces.length > 0 && (
          <section id="trending" className="container section" aria-labelledby="trending-title">
            <div className="section__head">
              <h2 id="trending-title">Trending</h2>
              <p>Our picks and the newest arrivals. Each one is still the only one, so don&apos;t wait.</p>
            </div>
            <div className="grid grid--editorial grid--trending">
              {trendingPieces.map((item, i) => (
                <ProductCard key={item.id} item={item} index={i} />
              ))}
            </div>
          </section>
        )}

        <section id="pieces" className="container section">
          <div className="section__head">
            <h2>The pieces</h2>
            <p>One of each. Add what you want to your bag, then pay before the cutoff to keep it.</p>
          </div>
          {gridPieces.length > 0 ? (
            <div className="grid grid--editorial">
              {gridPieces.map((item, i) => (
                <ProductCard key={item.id} item={item} index={i} featured={item.id === featured?.id} />
              ))}
            </div>
          ) : (
            <p className="empty">
              Everything has sold for now. Check back before the next delivery day, or <a href="/wholesale">order wholesale</a>.
            </p>
          )}
        </section>
      </main>
    </>
  );
}
