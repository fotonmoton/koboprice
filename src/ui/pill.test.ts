import { describe, expect, it } from "vitest";
import type { StorePrice } from "../bookPriceFor";
import type { LoadState, StoreRow } from "../usePrices";
import { bestRow, pillAriaLabel, pillState } from "./pill";

const row = (code: string, price?: StorePrice): StoreRow => ({
  countryCode: code,
  countryName: code,
  currencyCode: "usd",
  price,
  url: "",
  retrying: false,
});

describe("pillState", () => {
  it("follows the load when the book isn't owned", () => {
    const states: LoadState[] = ["idle", "loading", "done", "error"];
    expect(states.map((s) => pillState(s, false))).toEqual(states);
  });

  it("shows 'owned' for an idle or finished load of an owned book", () => {
    expect(pillState("idle", true)).toBe("owned");
    expect(pillState("done", true)).toBe("owned");
  });

  it("always shows real activity and errors, owned or not", () => {
    expect(pillState("loading", true)).toBe("loading");
    expect(pillState("error", true)).toBe("error");
  });
});

describe("pillAriaLabel", () => {
  it("names the button, and tells the progress or the best price", () => {
    expect(pillAriaLabel("idle")).toBe("Kobo prices");
    expect(pillAriaLabel("loading", "62%")).toBe("Kobo prices, loading 62%");
    expect(pillAriaLabel("done", "$7.43")).toBe("Kobo prices, cheapest $7.43");
  });

  it("says when nothing was found, or the load failed", () => {
    expect(pillAriaLabel("done")).toBe("Kobo prices, no prices found");
    expect(pillAriaLabel("error")).toBe(
      "Kobo prices, couldn't load, press to retry",
    );
  });

  it("says when the book is in the library", () => {
    expect(pillAriaLabel("owned")).toBe(
      "Kobo prices, this book is in your library",
    );
  });
});

describe("bestRow", () => {
  const loaded: StorePrice = {
    status: "loaded",
    url: "",
    localPrice: "",
    usd: { intValue: 743, formatted: "$7.43" },
    offers: [],
    missingPages: [],
  };

  it("is the first store that has a price", () => {
    const rows = [
      row("a", { status: "failed", kind: "timeout", message: "x" }),
      row("b", loaded),
      row("c", loaded),
    ];
    expect(bestRow(rows)?.countryCode).toBe("b");
  });

  it("is nothing when no store has a price", () => {
    expect(
      bestRow([row("a"), row("b", { status: "not-found", url: "" })]),
    ).toBeUndefined();
  });
});
