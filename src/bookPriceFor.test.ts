import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Book } from "./book";
import { bookPriceFor } from "./bookPriceFor";
import type { Country } from "./countries";
import { knownEditions, searchStore } from "./editions";
import { extractPrice } from "./extractPrice";
import { LookupError } from "./lookupError";
import { getRate } from "./rates";

vi.mock("./editions", () => ({
  searchStore: vi.fn(),
  knownEditions: vi.fn(),
}));
vi.mock("./extractPrice", () => ({ extractPrice: vi.fn() }));
vi.mock("./rates", () => ({ getRate: vi.fn(async () => 4) }));

const store = (countryCode: string, currencyCode = "pln"): Country => ({
  countryCode,
  countryName: countryCode,
  currencyCode,
});

const book: Book = {
  format: "ebook",
  slug: "some-book",
  language: "en",
  title: "Some Book",
  authors: ["Some Author"],
};

const url = (countryCode: string, slug: string) =>
  `https://www.kobo.com/${countryCode}/en/ebook/${slug}`;

// The page of each edition in a store, by url; anything else has no price.
const pages = (prices: Record<string, string>) =>
  vi.mocked(extractPrice).mockImplementation(async (u) => prices[u] ?? null);

const pagesRead = () => vi.mocked(extractPrice).mock.calls.map(([u]) => u);

// Each test uses its own store: prices are remembered for the day.
// what a store's search found: these editions of the book, sold
const found = (...slugs: string[]) => ({
  missingPages: [] as number[],
  listed: slugs,
  offers: slugs.map((slug) => ({
    slug,
    format: "ebook" as const,
    label: "Edition",
    price: "1,00",
  })),
});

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
    vi.mocked(searchStore).mockReset();
    vi.mocked(searchStore).mockResolvedValue(found());
    vi.mocked(knownEditions).mockReset();
    vi.mocked(knownEditions).mockReturnValue([]);
  });

  describe("the page's own edition comes first", () => {
    it("converts its price to USD", async () => {
      pages({ [url("pl", "some-book")]: "31,21 zł" });

      expect(await bookPriceFor(store("pl"), book)).toEqual({
        status: "loaded",
        url: url("pl", "some-book"),
        localPrice: "31,21 zł",
        usd: { intValue: 780, formatted: "$7.80" },
      });
    });

    it("needs neither a search nor other editions when it has a price", async () => {
      vi.mocked(knownEditions).mockReturnValue(["some-book-1"]);
      pages({
        [url("de", "some-book")]: "37,89 zł",
        [url("de", "some-book-1")]: "32,01 zł",
      });

      const price = await bookPriceFor(store("de"), book);

      expect(price).toMatchObject({ url: url("de", "some-book") });
      expect(pagesRead()).toEqual([url("de", "some-book")]);
      expect(searchStore).not.toHaveBeenCalled();
    });
  });

  describe("when the own edition has no price in the store", () => {
    it("tries editions other stores' searches found, without searching", async () => {
      vi.mocked(knownEditions).mockReturnValue(["some-book-1"]);
      pages({ [url("fr", "some-book-1")]: "26,06 zł" });

      expect(await bookPriceFor(store("fr"), book)).toMatchObject({
        status: "loaded",
        url: url("fr", "some-book-1"),
      });
      expect(searchStore).not.toHaveBeenCalled();
    });

    it("searches the store as the last resort", async () => {
      vi.mocked(searchStore).mockResolvedValue(found("some-book-2"));
      pages({ [url("it", "some-book-2")]: "10,00 zł" });

      expect(await bookPriceFor(store("it"), book)).toMatchObject({
        status: "loaded",
        url: url("it", "some-book-2"),
      });
      expect(searchStore).toHaveBeenCalledWith("it", book);
    });

    it("reads an edition's page only once", async () => {
      vi.mocked(knownEditions).mockReturnValue(["some-book", "some-book-1"]);
      vi.mocked(searchStore).mockResolvedValue(
        found("some-book-1", "some-book-2"),
      );
      pages({});

      await bookPriceFor(store("es"), book);

      expect(pagesRead()).toEqual([
        url("es", "some-book"),
        url("es", "some-book-1"),
        url("es", "some-book-2"),
      ]);
    });

    it("takes the first edition that has a price", async () => {
      vi.mocked(knownEditions).mockReturnValue(["a", "b"]);
      pages({ [url("nl", "a")]: "40,00 zł", [url("nl", "b")]: "10,00 zł" });

      expect(await bookPriceFor(store("nl"), book)).toMatchObject({
        url: url("nl", "a"),
      });
    });

    it("reports not-found, linking to the own edition, when nothing has a price", async () => {
      vi.mocked(knownEditions).mockReturnValue(["some-book-1"]);
      vi.mocked(searchStore).mockResolvedValue(found("some-book-2"));
      pages({});

      expect(await bookPriceFor(store("at"), book)).toEqual({
        status: "not-found",
        url: url("at", "some-book"),
      });
    });
  });

  describe("limits", () => {
    it("reads a bounded number of pages per store", async () => {
      vi.mocked(knownEditions).mockReturnValue(["a", "b", "c", "d", "e", "f"]);
      pages({});

      await bookPriceFor(store("be"), book);

      expect(extractPrice).toHaveBeenCalledTimes(4);
    });

    it("doesn't search once the limit is reached", async () => {
      vi.mocked(knownEditions).mockReturnValue(["a", "b", "c", "d"]);
      pages({});

      await bookPriceFor(store("lu"), book);

      expect(searchStore).not.toHaveBeenCalled();
    });
  });

  describe("remembering", () => {
    it("reads an edition's page once a day", async () => {
      pages({ [url("pt", "some-book")]: "31,21 zł" });
      await bookPriceFor(store("pt"), book);
      vi.mocked(extractPrice).mockClear();

      expect((await bookPriceFor(store("pt"), book)).status).toBe("loaded");
      expect(extractPrice).not.toHaveBeenCalled();
      expect(searchStore).not.toHaveBeenCalled();
    });

    it("remembers that an edition isn't sold in a store", async () => {
      pages({});
      await bookPriceFor(store("ro"), book);
      vi.mocked(extractPrice).mockClear();

      expect((await bookPriceFor(store("ro"), book)).status).toBe("not-found");
      expect(extractPrice).not.toHaveBeenCalled();
    });

    it("reuses prices when the book is opened from another edition's page", async () => {
      vi.mocked(searchStore).mockResolvedValue(found("some-book-1"));
      pages({ [url("fi", "some-book-1")]: "15,99 zł" });
      await bookPriceFor(store("fi"), book);
      vi.mocked(extractPrice).mockClear();
      vi.mocked(searchStore).mockClear();

      const price = await bookPriceFor(store("fi"), {
        ...book,
        slug: "some-book-1",
      });

      expect(price).toMatchObject({
        status: "loaded",
        url: url("fi", "some-book-1"),
      });
      expect(extractPrice).not.toHaveBeenCalled();
      expect(searchStore).not.toHaveBeenCalled();
    });

    it("keeps stores and books apart", async () => {
      pages({
        [url("ee", "some-book")]: "31,21 zł",
        [url("ee", "other-book")]: "10,00 zł",
      });

      const first = await bookPriceFor(store("ee"), book);
      const other = await bookPriceFor(store("ee"), {
        ...book,
        slug: "other-book",
      });

      expect(first).toMatchObject({ url: url("ee", "some-book") });
      expect(other).toMatchObject({ url: url("ee", "other-book") });
    });
  });

  describe("failures", () => {
    it("lets a failed page read through and doesn't remember it", async () => {
      vi.mocked(extractPrice).mockRejectedValueOnce(new Error("HTTP 503"));
      await expect(bookPriceFor(store("se"), book)).rejects.toThrow("HTTP 503");

      pages({ [url("se", "some-book")]: "15,99 zł" });
      expect((await bookPriceFor(store("se"), book)).status).toBe("loaded");
    });

    it("fails when the search can't be loaded, instead of guessing", async () => {
      vi.mocked(searchStore).mockRejectedValueOnce(new Error("HTTP 429"));
      pages({});

      await expect(bookPriceFor(store("cy"), book)).rejects.toThrow("HTTP 429");
    });

    it("doesn't search when the own edition's page can't be loaded", async () => {
      vi.mocked(extractPrice).mockRejectedValueOnce(new Error("HTTP 503"));

      await expect(bookPriceFor(store("mt"), book)).rejects.toThrow("HTTP 503");
      expect(searchStore).not.toHaveBeenCalled();
    });

    it("fails with a parse error when the price can't be read", async () => {
      pages({ [url("hu", "some-book")]: "Free" });

      await expect(bookPriceFor(store("hu"), book)).rejects.toMatchObject({
        kind: "parse",
      });
    });

    it("fails with a rates error when there is no exchange rate", async () => {
      pages({ [url("lv", "some-book")]: "31,21 zł" });
      vi.mocked(getRate).mockRejectedValueOnce(new LookupError("rates"));

      await expect(bookPriceFor(store("lv"), book)).rejects.toMatchObject({
        kind: "rates",
      });
    });
  });
});
