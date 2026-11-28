import { describe, expect, it } from "vitest";
import type { StorePrice } from "./bookPriceFor";
import type { StoreRow } from "./usePrices";
import { sortRows } from "./usePrices";

const row = (code: string, price?: StorePrice): StoreRow => ({
  countryCode: code,
  countryName: code,
  currencyCode: "usd",
  price,
});

const loaded = (cents: number): StorePrice => ({
  status: "loaded",
  url: "",
  localPrice: "",
  usd: { intValue: cents, formatted: "" },
});

const codes = (rows: StoreRow[]) => rows.map((r) => r.countryCode);

describe("sortRows", () => {
  it("puts the cheapest store first", () => {
    const rows = [
      row("a", loaded(900)),
      row("b", loaded(300)),
      row("c", loaded(600)),
    ];
    expect(codes(sortRows(rows))).toEqual(["b", "c", "a"]);
  });

  it("puts stores without a price after priced ones, in their original order", () => {
    const rows = [
      row("a"),
      row("b", { status: "not-found", url: "" }),
      row("c", loaded(500)),
      row("d", { status: "failed", message: "boom" }),
      row("e", loaded(400)),
    ];
    expect(codes(sortRows(rows))).toEqual(["e", "c", "a", "b", "d"]);
  });

  it("keeps the original order between equal prices", () => {
    const rows = [
      row("a", loaded(500)),
      row("b", loaded(500)),
      row("c", loaded(500)),
    ];
    expect(codes(sortRows(rows))).toEqual(["a", "b", "c"]);
  });

  it("doesn't modify the input", () => {
    const rows = [row("a", loaded(900)), row("b", loaded(300))];
    sortRows(rows);
    expect(codes(rows)).toEqual(["a", "b"]);
  });
});
