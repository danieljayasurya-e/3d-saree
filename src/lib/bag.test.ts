import { expect, test } from "vitest";
import { presets } from "./mix";
import { countItems, formatPrice, MAX_EACH, parseBag, subtotal, withQuantity } from "./bag";

const [peacock, , leaf, , , jet] = presets.map(({ id }) => id);

test("adds, changes and removes a saree without touching the original bag", () => {
  const one = withQuantity([], leaf, 1);
  const two = withQuantity(one, leaf, 2);
  expect(one).toEqual([{ id: leaf, quantity: 1 }]);
  expect(two).toEqual([{ id: leaf, quantity: 2 }]);
  expect(withQuantity(two, leaf, 0)).toEqual([]);
});

test("never holds more than the limit of one saree", () => {
  expect(withQuantity([], jet, 400)).toEqual([{ id: jet, quantity: MAX_EACH }]);
});

test("totals come from the catalogue", () => {
  const lines = [{ id: peacock, quantity: 2 }, { id: jet, quantity: 1 }];
  expect(countItems(lines)).toBe(3);
  expect(subtotal(lines)).toBe(26800 * 2 + 24500);
  expect(formatPrice(124500)).toBe("₹1,24,500");
});

test.each([
  ["nothing", null],
  ["broken text", "{oops"],
  ["the wrong shape", `{"id":"${jet}"}`],
  ["unknown or damaged entries", `[null,{"id":"free-saree","quantity":1},{"id":"${jet}","quantity":"9"},{"id":"${jet}","quantity":-3}]`],
])("a saved bag holding %s opens empty", (_, saved) => {
  expect(parseBag(saved)).toEqual([]);
});

test("a saved bag keeps its good entries and ignores saved prices", () => {
  expect(parseBag(`[{"id":"${jet}","quantity":2,"price":1},{"id":"nope","quantity":1}]`)).toEqual([{ id: jet, quantity: 2 }]);
});
