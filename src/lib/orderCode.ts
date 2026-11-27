// Order codes are generated on the server with a cryptographically random suffix,
// so they can't be guessed or counted by customers. The format is ORD-<6 digits>.
import { randomInt } from "node:crypto";

export function newOrderCode(): string {
  // 900000 possible values starting at 100000 keeps codes six digits long.
  return `ORD-${randomInt(100000, 1000000)}`;
}
