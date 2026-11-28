import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Book } from "./book";
import { bookPriceFor } from "./bookPriceFor";
import type { Country } from "./countries";
import { findEditions } from "./editions";
import { extractPrice } from "./extractPrice";

vi.mock("./editions", () => ({ findEditions: vi.fn() }));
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

// Each test uses its own store: the cache outlives a single test.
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
    vi.mocked(findEditions).mockReset();
    vi.mocked(findEditions).mockResolvedValue([]);
  });

  it("converts the price of the page's own edition to USD", async () => {
    pages({ [url("pl", "some-book")]: "31,21 zł" });

    expect(await bookPriceFor(store("pl"), book)).toEqual({
      status: "loaded",
      url: url("pl", "some-book"),
      localPrice: "31,21 zł",
      usd: { intValue: 780, formatted: "$7.80" },
    });
  });

  it("searches the store for the book's editions", async () => {
    pages({});
    await bookPriceFor(store("at"), book);

    expect(findEditions).toHaveBeenCalledWith("at", book);
  });

  it("shows the cheapest of several editions and links to it", async () => {
    vi.mocked(findEditions).mockResolvedValue(["some-book-1"]);
    pages({
      [url("de", "some-book")]: "37,89 zł", // $9.47
      [url("de", "some-book-1")]: "32,01 zł", // $8.00
    });

    const price = await bookPriceFor(store("de"), book);

    expect(price).toMatchObject({
      status: "loaded",
      url: url("de", "some-book-1"),
      usd: { intValue: 800 },
    });
  });

  it("keeps the page's own edition when it is the cheapest", async () => {
    vi.mocked(findEditions).mockResolvedValue(["some-book-1"]);
    pages({
      [url("fr", "some-book")]: "28,00 zł",
      [url("fr", "some-book-1")]: "32,01 zł",
    });

    expect(await bookPriceFor(store("fr"), book)).toMatchObject({
      url: url("fr", "some-book"),
    });
  });

  it("finds the price on another edition when the page's own isn't sold", async () => {
    vi.mocked(findEditions).mockResolvedValue(["some-book-1"]);
    pages({ [url("au", "some-book-1")]: "26,06 zł" });

    expect(await bookPriceFor(store("au"), book)).toMatchObject({
      status: "loaded",
      url: url("au", "some-book-1"),
    });
  });

  it("still checks the page's own edition when the search doesn't list it", async () => {
    vi.mocked(findEditions).mockResolvedValue([]);
    pages({ [url("it", "some-book")]: "10,00 zł" });

    expect((await bookPriceFor(store("it"), book)).status).toBe("loaded");
  });

  it("reads each edition once even if the search lists the page's own", async () => {
    vi.mocked(findEditions).mockResolvedValue(["some-book", "some-book-1"]);
    pages({});

    await bookPriceFor(store("es"), book);

    expect(vi.mocked(extractPrice).mock.calls.map(([u]) => u)).toEqual([
      url("es", "some-book"),
      url("es", "some-book-1"),
    ]);
  });

  it("reports not-found, linking to the own edition, when none has a price", async () => {
    vi.mocked(findEditions).mockResolvedValue(["some-book-1"]);
    pages({});

    expect(await bookPriceFor(store("nl"), book)).toEqual({
      status: "not-found",
      url: url("nl", "some-book"),
    });
  });

  it("looks at a bounded number of editions", async () => {
    vi.mocked(findEditions).mockResolvedValue(["a", "b", "c", "d", "e", "f"]);
    pages({});

    await bookPriceFor(store("be"), book);

    expect(extractPrice).toHaveBeenCalledTimes(4);
  });

  it("answers from the cache the second time", async () => {
    pages({ [url("pt", "some-book")]: "31,21 zł" });
    await bookPriceFor(store("pt"), book);
    vi.mocked(extractPrice).mockClear();
    vi.mocked(findEditions).mockClear();

    expect((await bookPriceFor(store("pt"), book)).status).toBe("loaded");
    expect(extractPrice).not.toHaveBeenCalled();
    expect(findEditions).not.toHaveBeenCalled();
  });

  it("caches per store and per book", async () => {
    pages({
      [url("ro", "some-book")]: "31,21 zł",
      [url("ro", "other-book")]: "10,00 zł",
    });
    const first = await bookPriceFor(store("ro"), book);
    const other = await bookPriceFor(store("ro"), {
      ...book,
      slug: "other-book",
    });

    expect(first).toMatchObject({ url: url("ro", "some-book") });
    expect(other).toMatchObject({ url: url("ro", "other-book") });
  });

  it("lets a failed lookup through and doesn't cache it", async () => {
    vi.mocked(extractPrice).mockRejectedValueOnce(new Error("HTTP 503"));
    await expect(bookPriceFor(store("fi"), book)).rejects.toThrow("HTTP 503");

    pages({ [url("fi", "some-book")]: "15,99 zł" });
    expect((await bookPriceFor(store("fi"), book)).status).toBe("loaded");
  });

  it("fails when the search can't be loaded, instead of guessing", async () => {
    vi.mocked(findEditions).mockRejectedValueOnce(new Error("HTTP 429"));
    await expect(bookPriceFor(store("se"), book)).rejects.toThrow("HTTP 429");
    expect(extractPrice).not.toHaveBeenCalled();
  });
});
