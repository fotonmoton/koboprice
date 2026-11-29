import { describe, expect, it } from "vitest";
import type { Book } from "./book";
import type { StorePrice } from "./bookPriceFor";
import type { StoreRow } from "./usePrices";
import { bestRow, sortRows, storeRow } from "./usePrices";

const row = (code: string, price?: StorePrice): StoreRow => ({
  countryCode: code,
  countryName: code,
  currencyCode: "usd",
  price,
  url: "",
  retrying: false,
});

const loaded = (cents: number): Extract<StorePrice, { status: "loaded" }> => ({
  status: "loaded",
  url: "",
  localPrice: "",
  usd: { intValue: cents, formatted: "" },
  offers: [],
  missingPages: [],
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

  it("puts failed stores after priced ones, then stores with no price, then those not looked up", () => {
    const rows = [
      row("a"),
      row("b", { status: "not-found", url: "" }),
      row("c", loaded(500)),
      row("d", { status: "failed", kind: "timeout", message: "boom" }),
      row("e", loaded(400)),
      row("f", { status: "failed", kind: "blocked", message: "slow down" }),
    ];
    expect(codes(sortRows(rows))).toEqual(["e", "c", "d", "f", "b", "a"]);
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

describe("bestRow", () => {
  it("is the first store that has a price", () => {
    const rows = [
      row("a", { status: "failed", kind: "timeout", message: "x" }),
      row("b", loaded(743)),
      row("c", loaded(743)),
    ];
    expect(bestRow(rows)?.countryCode).toBe("b");
  });

  it("is nothing when no store has a price", () => {
    expect(
      bestRow([row("a"), row("b", { status: "not-found", url: "" })]),
    ).toBeUndefined();
  });
});

describe("storeRow", () => {
  const book: Book = {
    format: "ebook",
    slug: "good-omens",
    language: "en",
    title: "Good Omens",
    authors: ["Neil Gaiman", "Terry Pratchett"],
  };
  const pl = { countryCode: "pl", countryName: "Poland", currencyCode: "pln" };
  const own = "https://www.kobo.com/pl/en/ebook/good-omens";

  it("links to the page's own edition until the store is looked up", () => {
    expect(storeRow(pl, book, undefined).url).toBe(own);
  });

  it("links to the cheapest edition once found", () => {
    const url = "https://www.kobo.com/pl/en/ebook/good-omens-1";
    expect(storeRow(pl, book, { ...loaded(800), url }).url).toBe(url);
  });

  it("says whether the store is being looked up again", () => {
    expect(storeRow(pl, book, undefined).retrying).toBe(false);
    expect(storeRow(pl, book, undefined, true).retrying).toBe(true);
  });

  it("keeps the own-edition link when nothing was found or the lookup failed", () => {
    expect(storeRow(pl, book, { status: "not-found", url: own }).url).toBe(own);
    expect(
      storeRow(pl, book, { status: "failed", kind: "unknown", message: "x" })
        .url,
    ).toBe(own);
  });
});
