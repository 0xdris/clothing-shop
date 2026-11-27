// Delivery days and payment cutoffs, all in Lagos time (UTC+1, no daylight saving).
//
// Rules from the seller:
// - Deliveries happen on Wednesday and Saturday.
// - Payment must be confirmed by 11:59pm the day before a delivery day
//   (Tuesday for Wednesday, Friday for Saturday).
// - A paid order that misses a cutoff rolls over to the next delivery day.
// - An unpaid order that misses its cutoff is released and its items return to stock.
//
// Why we do the maths ourselves instead of relying on the server's clock zone:
// the server may run in UTC, so every calculation converts to Lagos time first.

const LAGOS_OFFSET_MS = 60 * 60 * 1000; // UTC+1
const WEDNESDAY = 3;
const SATURDAY = 6;
const DELIVERY_WEEKDAYS = [WEDNESDAY, SATURDAY];

// Shift a real instant into "Lagos wall-clock" so getUTC* returns Lagos fields.
function toLagosWallClock(instant: Date): Date {
  return new Date(instant.getTime() + LAGOS_OFFSET_MS);
}

// Turn a Lagos wall-clock date-time back into a real instant.
function fromLagosWallClock(year: number, month: number, day: number, hour: number, minute: number, second: number): Date {
  const wall = Date.UTC(year, month, day, hour, minute, second);
  return new Date(wall - LAGOS_OFFSET_MS);
}

// Returns the delivery days (as Lagos local dates) that fall on or after a given instant.
// Starts from the Lagos date of `from` and looks 21 days ahead, which always covers
// at least one Wednesday and one Saturday.
function upcomingDeliveryDays(from: Date): { year: number; month: number; day: number; weekday: number }[] {
  const wall = toLagosWallClock(from);
  const days: { year: number; month: number; day: number; weekday: number }[] = [];
  for (let offset = 0; offset <= 21; offset++) {
    const d = new Date(Date.UTC(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate() + offset));
    const weekday = d.getUTCDay();
    if (DELIVERY_WEEKDAYS.includes(weekday)) {
      days.push({ year: d.getUTCFullYear(), month: d.getUTCMonth(), day: d.getUTCDate(), weekday });
    }
  }
  return days;
}

// The payment cutoff for a delivery day: 11:59:59pm Lagos time the day before.
export function paymentCutoffFor(delivery: { year: number; month: number; day: number }): Date {
  return fromLagosWallClock(delivery.year, delivery.month, delivery.day - 1, 23, 59, 59);
}

// Which delivery day should an order paid at `paidAt` be assigned to?
// It is the first delivery day whose cutoff has not passed yet. This one rule also
// covers rollover: a late payment naturally lands on the next delivery day.
export function assignDeliveryDay(paidAt: Date): Date {
  const candidates = upcomingDeliveryDays(paidAt);
  for (const d of candidates) {
    const cutoff = paymentCutoffFor(d);
    if (paidAt.getTime() <= cutoff.getTime()) {
      // Return the delivery day itself as a Lagos midnight instant, for display and storage.
      return fromLagosWallClock(d.year, d.month, d.day, 0, 0, 0);
    }
  }
  // Unreachable given the 21-day window, but failing loudly is better than a silent wrong date.
  throw new Error("No delivery day found within 21 days");
}

// When an unpaid order should be released: the cutoff of the delivery day it was
// placed for. Paying before that moment keeps the order alive.
export function releaseTimeForUnpaidOrder(placedAt: Date): Date {
  const deliveryDay = assignDeliveryDay(placedAt);
  const wall = toLagosWallClock(deliveryDay);
  return paymentCutoffFor({
    year: wall.getUTCFullYear(),
    month: wall.getUTCMonth(),
    day: wall.getUTCDate(),
  });
}
