// Demo seed data for development. Replace with the seller's real catalogue once
// she has sent it. Prices are in naira.
//
// Photos: a few pieces use free Unsplash photos (Unsplash License) as stand-ins
// until the seller uploads her own through the admin. Each address was checked
// to return HTTP 200 and to show a garment that matches the piece. Pieces with
// no matching photo have an empty imageUrls list and show a colour panel instead.
import type { Category, Item, RetailSet, WholesaleBundle } from "../lib/types.ts";

export const CATEGORIES: Category[] = [
  "shirts", "t-shirts", "jeans", "joggers", "shorts", "pants", "sweatshirts", "caps", "undies",
];

const unsplash = (photoId: string) =>
  `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=900&q=70`;

// Lifestyle photos for the hero backdrop. Decorative only.
export const HERO_IMAGES: string[] = [
  unsplash("1441984904996-e0b6ba687e04"), // boutique rail, Clark Street Mercantile
  unsplash("1750603247133-1fd1b4e4aca4"), // minimalist boutique rail, Samuel Sng
];

type SeedPiece = Omit<Item, "brand" | "status" | "imageUrls" | "trending" | "description"> & Partial<Pick<Item, "status" | "soldInOrderCode" | "imageUrls" | "trending">>;

// Demo descriptions. They describe style and use only. TODO(owner): replace them with
// each real piece's fabric, fit, condition and measurements; that's what buyers ask about.
const DESCRIPTIONS: Record<string, string> = {
  "shirt-01": "A blue Oxford that works with jeans on Saturday and trousers on Monday. Wear it buttoned up or open over a tee.",
  "shirt-02": "The white shirt everyone needs one of. Clean enough for work, easy enough to roll the sleeves and go out.",
  "shirt-03": "A black Oxford for evenings. Sharp with tailored trousers, relaxed with dark jeans.",
  "shirt-04": "A light linen shirt in sand for hot days. It creases, and that's part of the look.",
  "tee-01": "An olive tee with a front graphic. Easy with joggers or shorts.",
  "tee-02": "A cream crew-neck tee, soft and plain. Layers under anything.",
  "tee-03": "A heavyweight navy tee that holds its shape. Boxy and a little oversized.",
  "jean-01": "Slim indigo jeans that sit close without being tight. Dress them up or down.",
  "jean-02": "Straight-leg black jeans with an easy, relaxed line. Goes with everything in this shop.",
  "jog-01": "Grey track joggers for errands, travel and rest days.",
  "jog-02": "Charcoal fleece joggers, warm and soft on the inside. Made for staying in.",
  "short-01": "Stone chino shorts with a clean finish. Smart enough for brunch.",
  "short-02": "Olive cargo shorts with roomy pockets. Built for long days out.",
  "pant-01": "Navy tailored trousers with a sharp crease. For work, weddings and anything formal.",
  "sweat-01": "A rust hoodie in a warm, earthy colour. Throw it over anything when the evening cools.",
  "cap-01": "A black snapback with an adjustable strap. Finishes any casual look.",
  "cap-02": "A sand bucket hat that keeps the sun off. Pairs well with linen and shorts.",
  "undy-01": "A pack of black trunks in size M. Unworn and still in their packaging.",
  "undy-02": "A pack of grey trunks in size L. Unworn and still in their packaging.",
};

// Every piece starts available, not trending, with no photo unless stated.
const piece = (p: SeedPiece): Item => ({ brand: "", status: "available", imageUrls: [], trending: false, description: DESCRIPTIONS[p.id] ?? "", ...p });

export const SEED_ITEMS: Item[] = [
  // Shirts
  piece({ id: "shirt-01", name: "Oxford shirt", category: "shirts", colour: "Blue", size: "M", singlePriceNgn: 9000,
    imageUrls: [unsplash("1603252110971-b8a57087be18")] }), // light blue shirt on a rail, Nimble Made
  piece({ id: "shirt-02", name: "Oxford shirt", category: "shirts", colour: "White", size: "M", singlePriceNgn: 9000 }),
  piece({ id: "shirt-03", name: "Oxford shirt", category: "shirts", colour: "Black", size: "L", singlePriceNgn: 9000 }),
  piece({ id: "shirt-04", name: "Linen shirt", category: "shirts", colour: "Sand", size: "L", singlePriceNgn: 11000 }),

  // T-shirts
  piece({ id: "tee-01", name: "Graphic tee", category: "t-shirts", colour: "Olive", size: "M", singlePriceNgn: 6000 }),
  piece({ id: "tee-02", name: "Crew tee", category: "t-shirts", colour: "Cream", size: "L", singlePriceNgn: 6500, status: "sold", soldInOrderCode: "ORD-204118",
    imageUrls: [unsplash("1778671394516-8270eac13c42")] }), // plain tee on a wooden hanger, Avtar Singh
  piece({ id: "tee-03", name: "Heavy tee", category: "t-shirts", colour: "Navy", size: "XL", singlePriceNgn: 7500 }),

  // Jeans
  piece({ id: "jean-01", name: "Slim jeans", category: "jeans", colour: "Indigo", size: "32", singlePriceNgn: 14000, trending: true,
    imageUrls: [unsplash("1694725369688-d17391c94876")] }), // stacked indigo jeans, Pasquale Farro
  piece({ id: "jean-02", name: "Straight jeans", category: "jeans", colour: "Black", size: "34", singlePriceNgn: 13500 }),

  // Joggers
  piece({ id: "jog-01", name: "Track joggers", category: "joggers", colour: "Grey", size: "L", singlePriceNgn: 11000 }),
  piece({ id: "jog-02", name: "Fleece joggers", category: "joggers", colour: "Charcoal", size: "M", singlePriceNgn: 12000 }),

  // Shorts
  piece({ id: "short-01", name: "Chino shorts", category: "shorts", colour: "Stone", size: "M", singlePriceNgn: 8000 }),
  piece({ id: "short-02", name: "Cargo shorts", category: "shorts", colour: "Olive", size: "L", singlePriceNgn: 9000 }),

  // Pants
  piece({ id: "pant-01", name: "Tailored trousers", category: "pants", colour: "Navy", size: "M", singlePriceNgn: 15000 }),

  // Sweatshirts
  piece({ id: "sweat-01", name: "Hoodie", category: "sweatshirts", colour: "Rust", size: "L", singlePriceNgn: 13000, trending: true }),

  // Caps
  piece({ id: "cap-01", name: "Snapback cap", category: "caps", colour: "Black", size: "One size", singlePriceNgn: 5000 }),
  piece({ id: "cap-02", name: "Bucket hat", category: "caps", colour: "Sand", size: "One size", singlePriceNgn: 5500 }),

  // Undies
  piece({ id: "undy-01", name: "Trunk pack", category: "undies", colour: "Black", size: "M", singlePriceNgn: 4500 }),
  piece({ id: "undy-02", name: "Trunk pack", category: "undies", colour: "Grey", size: "L", singlePriceNgn: 4500 }),
];

// Admin-built sets of unique pieces at a fixed price. Each piece is in at most one set.
export const SEED_SETS: RetailSet[] = [
  { id: "set-01", name: "Oxford trio", itemIds: ["shirt-01", "shirt-02", "shirt-03"], setPriceNgn: 24000, archived: false,
    description: "Three Oxford shirts in blue, white and black. A shirt for every day of the working week, and then some." },
  { id: "set-02", name: "Weekend set", itemIds: ["tee-03", "jog-02", "cap-02"], setPriceNgn: 22000, archived: false,
    description: "A heavy tee, fleece joggers and a bucket hat. Everything you need for a slow Saturday." },
  { id: "set-03", name: "Denim pair", itemIds: ["jean-01", "jean-02"], setPriceNgn: 25000, archived: false,
    description: "Slim indigo and straight black jeans. Two fits, two colours, one price." },
  { id: "set-04", name: "Lounge pair", itemIds: ["jog-01", "sweat-01"], setPriceNgn: 22000, archived: false,
    description: "Grey track joggers and a rust hoodie. Comfortable at home and decent enough to step out in." },
  { id: "set-05", name: "Summer pair", itemIds: ["short-01", "tee-01"], setPriceNgn: 13000, archived: false,
    description: "Stone chino shorts and an olive graphic tee. Made for hot afternoons." },
  { id: "set-06", name: "Smart set", itemIds: ["shirt-04", "pant-01"], setPriceNgn: 24000, archived: false,
    description: "A linen shirt and navy tailored trousers. Ready for an event without trying too hard." },
  { id: "set-07", name: "Essentials pack", itemIds: ["undy-01", "undy-02", "cap-01"], setPriceNgn: 13500, archived: false,
    description: "Two packs of trunks and a black snapback. The basics, sorted in one go." },
];

// Wholesale bundles are generic and the admin fills them by hand.
export const SEED_WHOLESALE_BUNDLES: WholesaleBundle[] = [
  { id: "wb-01", name: "Mixed tees, 12 pcs", pieces: 12, pricePerBundleNgn: 60000, inStock: true,
    description: "Twelve tees in mixed colours and sizes, picked by hand for each order. Good for a first restock." },
  { id: "wb-02", name: "Mixed joggers, 12 pcs", pieces: 12, pricePerBundleNgn: 110000, inStock: false,
    description: "Twelve pairs of joggers in mixed colours and sizes, picked by hand for each order." },
];
