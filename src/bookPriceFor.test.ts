import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { bookPriceFor } from "./bookPriceFor";
import type { Country } from "./countries";
import { extractPrice } from "./extractPrice";

vi.mock("./bookUrl", () => ({
  bookUrl: (code: string) => `https://www.kobo.com/${code}/en/ebook/some-book`,
}));
vi.mock("./extractPrice", () => ({ extractPrice: vi.fn() }));
vi.mock("./rates", () => ({ getRate: vi.fn(async () => 4) }));

const pl: Country = {
  countryCode: "pl",
  countryName: "Poland",
  currencyCode: "pln",
};
const de: Country = {
  countryCode: "de",
  countryName: "Germany",
  currencyCode: "eur",
};

const fr: Country = {
  countryCode: "fr",
  countryName: "France",
  currencyCode: "eur",
};

// Each test uses its own country: the cache outlives a single test.
describe("bookPriceFor", () => {
  beforeAll(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    });
  });

  beforeEach(() => {
    vi.mocked(extractPrice).mockReset();
  });

  it("converts a found price to USD", async () => {
    vi.mocked(extractPrice).mockResolvedValue("31,21 zł");

    expect(await bookPriceFor(pl)).toEqual({
      status: "loaded",
      url: "https://www.kobo.com/pl/en/ebook/some-book",
      localPrice: "31,21 zł",
      usd: { intValue: 780, formatted: "$7.80" },
    });
  });

  it("answers from the cache the second time", async () => {
    // pl was looked up in the test above
    expect((await bookPriceFor(pl)).status).toBe("loaded");
    expect(extractPrice).not.toHaveBeenCalled();
  });

  it("reports not-found when the page has no price", async () => {
    vi.mocked(extractPrice).mockResolvedValue(null);

    expect(await bookPriceFor(de)).toEqual({
      status: "not-found",
      url: "https://www.kobo.com/de/en/ebook/some-book",
    });
  });

  it("lets a failed lookup through and doesn't cache it", async () => {
    vi.mocked(extractPrice).mockRejectedValueOnce(new Error("HTTP 503"));
    await expect(bookPriceFor(fr)).rejects.toThrow("HTTP 503");

    vi.mocked(extractPrice).mockResolvedValue("15,99 €");
    expect((await bookPriceFor(fr)).status).toBe("loaded");
  });
});
