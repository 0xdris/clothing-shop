// Wholesale rules from the seller: the minimum order is 12 pieces, in any mix of
// bundles. We count pieces (not bundles) so a 6-piece bundle x2 counts as 12.

export const WHOLESALE_MINIMUM_PIECES = 12;

export function canPlaceWholesaleOrder(totalPieces: number): boolean {
  return Number.isInteger(totalPieces) && totalPieces >= WHOLESALE_MINIMUM_PIECES;
}

// The admin must approve a wholesale account before wholesale prices are shown.
// Sign-up alone never grants wholesale pricing, because anyone can tick "wholesaler".
export function showWholesalePrices(account: { type: "retail" | "wholesale"; approved: boolean }): boolean {
  return account.type === "wholesale" && account.approved;
}
