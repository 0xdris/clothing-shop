import { test } from "node:test";
import assert from "node:assert/strict";
import { normalisePhone, validateCheckout } from "../src/lib/validation.ts";

test("Nigerian numbers are normalised to +234 form", () => {
  assert.equal(normalisePhone("0801 234 5678"), "+2348012345678");
  assert.equal(normalisePhone("+234 801 234 5678"), "+2348012345678");
  assert.equal(normalisePhone("2348012345678"), "+2348012345678");
});

test("Malformed numbers are rejected", () => {
  assert.equal(normalisePhone("12345"), null);
  assert.equal(normalisePhone("08012345"), null);
});

test("Checkout reports every bad field, not just the first", () => {
  const r = validateCheckout({ fullName: "A", phone: "x", deliveryAddress: "short" });
  assert.equal(r.ok, false);
  if (!r.ok) assert.deepEqual(Object.keys(r.errors).sort(), ["deliveryAddress", "fullName", "phone"]);
});

test("Valid checkout returns trimmed, normalised values", () => {
  const r = validateCheckout({ fullName: "  Ada Obi ", phone: "0801 234 5678", deliveryAddress: "12 Allen Avenue, Ikeja, Lagos" });
  assert.equal(r.ok, true);
  if (r.ok) {
    assert.equal(r.value.fullName, "Ada Obi");
    assert.equal(r.value.phone, "+2348012345678");
  }
});
