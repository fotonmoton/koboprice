import { describe, expect, it } from "vitest";
import { convertPrice } from "./convertPrice";
import "./logger";

// Characterization tests: they pin down what convertPrice does today.
describe("convertPrice", () => {
  it("converts a comma-decimal euro price", async () => {
    expect(await convertPrice("16,79 €", "eur", 0.9)).toEqual({
      intValue: 1866,
      formatted: "$18.66",
    });
  });

  it("converts a dot-decimal price with a currency symbol", async () => {
    expect(await convertPrice("$18.39", "usd", 1)).toEqual({
      intValue: 1839,
      formatted: "$18.39",
    });
  });

  it("converts jpy with a thousands separator", async () => {
    expect(await convertPrice("¥1,200", "jpy", 150)).toEqual({
      intValue: 800,
      formatted: "$8.00",
    });
  });
});
