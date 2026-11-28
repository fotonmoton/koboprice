import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Book } from "./book";
import { bookPriceFor } from "./bookPriceFor";
import type { Country } from "./countries";
import { knownOffers, searchStore } from "./editions";
import { extractPrice } from "./extractPrice";
import { LookupError } from "./lookupError";
import type { EditionOffer } from "./offers";
import { getRate } from "./rates";

vi.mock("./editions", () => ({
  searchStore: vi.fn(),
  knownOffers: vi.fn(),
}));
vi.mock("./extractPrice", () => ({ extractPrice: vi.fn() }));
// 4 units of the store's currency are 1 USD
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

const url = (countryCode: string, slug: string, format = "ebook") =>
  `https://www.kobo.com/${countryCode}/en/${format}/${slug}`;

// The page of each edition in a store, by url; anything else has no price.
const pages = (prices: Record<string, string>) =>
  vi.mocked(extractPrice).mockImplementation(async (u) => prices[u] ?? null);

const pagesRead = () => vi.mocked(extractPrice).mock.calls.map(([u]) => u);

const offer = (
  slug: string,
  price: string,
  format: "ebook" | "audiobook" = "ebook",
  label = `label of ${slug}`,
): EditionOffer => ({ slug, format, label, price });

// What a store's search found. By default it lists the book's own edition, so
// that its page isn't read.
const searched = (
  offers: EditionOffer[],
  options: { listed?: string[]; missingPages?: number[] } = {},
) => ({
  listed: options.listed ?? ["some-book", ...offers.map((o) => o.slug)],
  offers,
  missingPages: options.missingPages ?? [],
});

// Each test uses its own store: prices are remembered for the day.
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
    pages({});
    vi.mocked(searchStore).mockReset();
    vi.mocked(searchStore).mockResolvedValue(searched([]));
    vi.mocked(knownOffers).mockReset();
    vi.mocked(knownOffers).mockReturnValue([]);
    vi.mocked(getRate).mockClear();
  });

  describe("what a store sells", () => {
    it("lists the offers in USD with their pages, and prices the store by the cheapest", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([
          offer("some-book-1", "40,00 zł"),
          offer("some-book-2", "20,00 zł"),
        ]),
      );

      expect(await bookPriceFor(store("pl"), book)).toEqual({
        status: "loaded",
        url: url("pl", "some-book-2"),
        localPrice: "20,00 zł",
        usd: { intValue: 500, formatted: "$5.00" },
        offers: [
          {
            slug: "some-book-2",
            format: "ebook",
            label: "label of some-book-2",
            price: "20,00 zł",
            url: url("pl", "some-book-2"),
            usd: { intValue: 500, formatted: "$5.00" },
          },
          {
            slug: "some-book-1",
            format: "ebook",
            label: "label of some-book-1",
            price: "40,00 zł",
            url: url("pl", "some-book-1"),
            usd: { intValue: 1000, formatted: "$10.00" },
          },
        ],
        missingPages: [],
      });
    });

    it("puts the book's own medium first, cheapest first, and prices the store by it even when the other medium is cheaper", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([
          offer("audio-1", "12,00 zł", "audiobook"),
          offer("some-book-1", "40,00 zł"),
          offer("audio-2", "8,00 zł", "audiobook"),
          offer("some-book-2", "20,00 zł"),
        ]),
      );

      const price = await bookPriceFor(store("de"), book);

      expect(price).toMatchObject({
        status: "loaded",
        usd: { intValue: 500 },
      });
      expect(
        price.status === "loaded" && price.offers.map((o) => o.slug),
      ).toEqual(["some-book-2", "some-book-1", "audio-2", "audio-1"]);
    });

    it("links each offer to its own medium's page", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([
          offer("some-book-1", "40,00 zł"),
          offer("audio-1", "80,00 zł", "audiobook"),
        ]),
      );

      const price = await bookPriceFor(store("fr"), book);

      expect(
        price.status === "loaded" && price.offers.map((o) => o.url),
      ).toEqual([url("fr", "some-book-1"), url("fr", "audio-1", "audiobook")]);
    });

    it("reports not-found, linking to the own edition, when the store sells none", async () => {
      expect(await bookPriceFor(store("it"), book)).toEqual({
        status: "not-found",
        url: url("it", "some-book"),
      });
    });

    it("reports not-found when the store only sells the other medium", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([offer("audio-1", "80,00 zł", "audiobook")]),
      );

      expect(await bookPriceFor(store("es"), book)).toEqual({
        status: "not-found",
        url: url("es", "some-book"),
      });
    });

    it("says which pages of the search couldn't be read", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([offer("some-book-1", "40,00 zł")], { missingPages: [2, 3] }),
      );

      expect(await bookPriceFor(store("nl"), book)).toMatchObject({
        missingPages: [2, 3],
      });
    });

    it("leaves out an offer whose price can't be read", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([offer("free-one", "Free"), offer("some-book-1", "20,00 zł")]),
      );

      const price = await bookPriceFor(store("at"), book);

      expect(
        price.status === "loaded" && price.offers.map((o) => o.slug),
      ).toEqual(["some-book-1"]);
    });

    it("fails with a parse error when no price can be read", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([offer("free-one", "Free")]),
      );

      await expect(bookPriceFor(store("be"), book)).rejects.toMatchObject({
        kind: "parse",
      });
    });

    it("fails with a rates error when there is no exchange rate", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([offer("some-book-1", "20,00 zł")]),
      );
      vi.mocked(getRate).mockRejectedValueOnce(new LookupError("rates"));

      await expect(bookPriceFor(store("lv"), book)).rejects.toMatchObject({
        kind: "rates",
      });
    });

    it("doesn't ask for exchange rates when there is nothing to price", async () => {
      await bookPriceFor(store("lt"), book);

      expect(getRate).not.toHaveBeenCalled();
    });
  });

  describe("the page's own edition", () => {
    it("isn't read when the results list it", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([offer("some-book", "30,00 zł")]),
      );

      await bookPriceFor(store("ee"), book);

      expect(extractPrice).not.toHaveBeenCalled();
    });

    it("isn't read when the results list it without a price: it isn't sold there", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([offer("some-book-1", "20,00 zł")], {
          listed: ["some-book", "some-book-1"],
        }),
      );

      await bookPriceFor(store("fi"), book);

      expect(extractPrice).not.toHaveBeenCalled();
    });

    it("is read when the results don't list it, and joins the offers", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([offer("some-book-1", "40,00 zł")], {
          listed: ["some-book-1"],
        }),
      );
      pages({ [url("gr", "some-book")]: "30,00 zł" });

      const price = await bookPriceFor(store("gr"), book);

      expect(pagesRead()).toEqual([url("gr", "some-book")]);
      expect(price).toMatchObject({
        url: url("gr", "some-book"),
        usd: { intValue: 750 },
      });
      expect(
        price.status === "loaded" && price.offers.map((o) => [o.slug, o.label]),
      ).toEqual([
        ["some-book", "This edition"],
        ["some-book-1", "label of some-book-1"],
      ]);
    });

    it("is left out when its page has no price", async () => {
      vi.mocked(searchStore).mockResolvedValue(
        searched([offer("some-book-1", "40,00 zł")], {
          listed: ["some-book-1"],
        }),
      );

      const price = await bookPriceFor(store("ie"), book);

      expect(pagesRead()).toEqual([url("ie", "some-book")]);
      expect(price.status === "loaded" && price.offers).toHaveLength(1);
    });

    it("is the store's only offer when the book can't be searched", async () => {
      vi.mocked(searchStore).mockResolvedValue(searched([], { listed: [] }));
      pages({ [url("lu", "some-book")]: "31,21 zł" });

      expect(await bookPriceFor(store("lu"), book)).toMatchObject({
        status: "loaded",
        url: url("lu", "some-book"),
        usd: { intValue: 780, formatted: "$7.80" },
      });
    });

    it("is read once a day", async () => {
      vi.mocked(searchStore).mockResolvedValue(searched([], { listed: [] }));
      pages({ [url("mt", "some-book")]: "31,21 zł" });
      await bookPriceFor(store("mt"), book);
      vi.mocked(extractPrice).mockClear();

      expect((await bookPriceFor(store("mt"), book)).status).toBe("loaded");
      expect(extractPrice).not.toHaveBeenCalled();
    });
  });

  describe("when the store's search can't be read", () => {
    const refused = () => new LookupError("blocked", "HTTP 429");

    beforeEach(() => {
      vi.mocked(searchStore).mockRejectedValue(refused());
    });

    it("falls back to the page of the page's own edition", async () => {
      pages({ [url("pt", "some-book")]: "31,21 zł" });

      expect(await bookPriceFor(store("pt"), book)).toMatchObject({
        status: "loaded",
        url: url("pt", "some-book"),
        localPrice: "31,21 zł",
        usd: { intValue: 780, formatted: "$7.80" },
        missingPages: [],
      });
    });

    it("then to editions that searches in other stores found, with their labels", async () => {
      vi.mocked(knownOffers).mockReturnValue([
        offer("some-book-1", "ignored", "ebook", "2018 · The Series"),
      ]);
      pages({ [url("ro", "some-book-1")]: "26,06 zł" });

      const price = await bookPriceFor(store("ro"), book);

      expect(price).toMatchObject({ url: url("ro", "some-book-1") });
      expect(price.status === "loaded" && price.offers[0].label).toBe(
        "2018 · The Series",
      );
    });

    it("takes the first edition that has a price", async () => {
      vi.mocked(knownOffers).mockReturnValue([
        offer("a", "x"),
        offer("b", "x"),
      ]);
      pages({ [url("sk", "a")]: "40,00 zł", [url("sk", "b")]: "10,00 zł" });

      expect(await bookPriceFor(store("sk"), book)).toMatchObject({
        url: url("sk", "a"),
      });
    });

    it("reads a bounded number of pages", async () => {
      vi.mocked(knownOffers).mockReturnValue(
        ["a", "b", "c", "d", "e", "f"].map((slug) => offer(slug, "x")),
      );

      await expect(bookPriceFor(store("si"), book)).rejects.toThrow();

      expect(extractPrice).toHaveBeenCalledTimes(4);
    });

    it("fails with the search's own error when no edition has a price", async () => {
      await expect(bookPriceFor(store("cy"), book)).rejects.toMatchObject({
        kind: "blocked",
        detail: "HTTP 429",
      });
    });

    it("fails when an edition's page can't be loaded", async () => {
      vi.mocked(extractPrice).mockRejectedValueOnce(new Error("HTTP 503"));

      await expect(bookPriceFor(store("hu"), book)).rejects.toThrow("HTTP 503");
    });

    it("fails with a parse error when the only price can't be read", async () => {
      pages({ [url("hr", "some-book")]: "Free" });

      await expect(bookPriceFor(store("hr"), book)).rejects.toMatchObject({
        kind: "parse",
      });
    });

    it("doesn't remember a failed page read", async () => {
      vi.mocked(extractPrice).mockRejectedValueOnce(new Error("HTTP 503"));
      await expect(bookPriceFor(store("bg"), book)).rejects.toThrow();

      pages({ [url("bg", "some-book")]: "15,99 zł" });
      expect((await bookPriceFor(store("bg"), book)).status).toBe("loaded");
    });
  });

  it("keeps stores and books apart", async () => {
    vi.mocked(searchStore).mockResolvedValue(searched([], { listed: [] }));
    pages({
      [url("dk", "some-book")]: "31,21 zł",
      [url("dk", "other-book")]: "10,00 zł",
    });

    const first = await bookPriceFor(store("dk"), book);
    const other = await bookPriceFor(store("dk"), {
      ...book,
      slug: "other-book",
    });

    expect(first).toMatchObject({ url: url("dk", "some-book") });
    expect(other).toMatchObject({ url: url("dk", "other-book") });
  });
});
