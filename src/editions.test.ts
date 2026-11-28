// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Book } from "./book";
import { knownOffers, searchStore } from "./editions";
import { fetchDocument } from "./fetchDocument";
import { LookupError } from "./lookupError";
import { blockSearches, guardedSearch } from "./searchGuard";

vi.mock("./fetchDocument", () => ({ fetchDocument: vi.fn() }));
// the guard has its own tests; here it just runs the search
vi.mock("./searchGuard", () => ({
  guardedSearch: vi.fn((search: () => unknown) => search()),
  blockSearches: vi.fn(),
}));

const book: Book = {
  format: "ebook",
  slug: "good-omens",
  language: "en",
  title: "Good Omens",
  authors: ["Neil Gaiman", "Terry Pratchett"],
};

const authors = `<a href="/author/neil-gaiman">Neil Gaiman</a> <a href="/author/terry-pratchett">Terry Pratchett</a>`;

type Item = {
  path: string;
  title: string;
  authors?: string;
  // as the store shows it; left out for an edition it doesn't sell
  price?: string;
  year?: string;
};

// `total` is the number of results the search has in all, which says how many
// pages there are; a page that doesn't say has only itself.
const resultsPage = (items: Item[], total?: number) =>
  new DOMParser().parseFromString(
    (total
      ? `<p data-testid="total-results-search">Showing 1 - 12 of ${total} Results</p>`
      : "") +
      items
        .map(
          (i) => `
          <div>
            <a data-testid="title" href="${i.path}">${i.title}</a>
            <div>${i.authors ?? authors}</div>
            ${i.year ? `<div data-testid="book-card-pulication-year"><p>${i.year}</p></div>` : ""}
            ${i.price ? `<div data-testid="x-pricing"><div><span><span>Price</span>${i.price}</span></div></div>` : ""}
          </div>`,
        )
        .join(""),
    "text/html",
  );

// editions of the book that the store sells, each for 1,00 zł
const listing = (...slugs: string[]) =>
  resultsPage(
    slugs.map((slug) => ({
      path: `/pl/en/ebook/${slug}`,
      title: "Good Omens",
      price: "1,00 zł",
    })),
  );

const slugsOf = (search: { offers: { slug: string }[] }) =>
  search.offers.map((offer) => offer.slug);

// Searches are remembered for the day, so each test searches its own store.
let counter = 0;
const freshStore = () => `store${counter++}`;

describe("searchStore", () => {
  beforeAll(() => {
    const data = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => data.get(key) ?? null,
      setItem: (key: string, value: string) => void data.set(key, value),
    });
  });

  beforeEach(() => {
    vi.mocked(fetchDocument).mockReset();
  });

  it("searches the store for the title and authors", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(resultsPage([]));
    const store = freshStore();

    await searchStore(store, book);

    expect(fetchDocument).toHaveBeenCalledWith(
      `https://www.kobo.com/${store}/en/search?query=Good%20Omens%20Neil%20Gaiman%20Terry%20Pratchett`,
    );
  });

  it("returns the editions of this book that the store sells, with their prices", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      resultsPage([
        {
          path: "/pl/en/ebook/good-omens-1",
          title: "Good Omens",
          price: "37,89 zł",
          year: "2018",
        },
        {
          path: "/pl/en/ebook/good-omens",
          title: "Good Omens",
          price: "32,01 zł",
          year: "2004",
        },
      ]),
    );

    const search = await searchStore(freshStore(), book);

    expect(search.offers).toEqual([
      {
        slug: "good-omens-1",
        format: "ebook",
        label: "2018",
        price: "37,89 zł",
      },
      {
        slug: "good-omens",
        format: "ebook",
        label: "2004",
        price: "32,01 zł",
      },
    ]);
  });

  it("lists an edition the store has no price for, but doesn't offer it", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      resultsPage([
        { path: "/de/en/ebook/good-omens-1", title: "Good Omens" },
        {
          path: "/de/en/ebook/good-omens",
          title: "Good Omens",
          price: "7,48 €",
        },
      ]),
    );

    const search = await searchStore(freshStore(), book);

    expect(search.listed).toEqual(["good-omens-1", "good-omens"]);
    expect(slugsOf(search)).toEqual(["good-omens"]);
  });

  it("offers the other medium too, after the book's own, and leaves out other titles and other authors", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      resultsPage([
        {
          path: "/pl/en/audiobook/good-omens-10",
          title: "Good Omens",
          price: "99,00 zł",
        },
        {
          path: "/pl/en/ebook/good-omens-script-book",
          title: "Good Omens Script Book",
          price: "10,00 zł",
        },
        {
          path: "/pl/en/ebook/good-omens-analysis",
          title: "Good Omens",
          authors: `<a href="/author/bright-summaries">Bright Summaries</a>`,
          price: "5,00 zł",
        },
        {
          path: "/pl/en/ebook/good-omens-1",
          title: "Good Omens",
          price: "37,89 zł",
        },
      ]),
    );

    const search = await searchStore(freshStore(), book);

    expect(slugsOf(search)).toEqual(["good-omens-1", "good-omens-10"]);
    expect(search.listed).toEqual(["good-omens-10", "good-omens-1"]);
  });

  it("finds nothing when the search page doesn't exist", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(null);

    expect(await searchStore(freshStore(), book)).toEqual({
      listed: [],
      offers: [],
      missingPages: [],
    });
  });

  it("doesn't search for a book whose title or authors are unknown", async () => {
    const store = freshStore();
    const nothing = { listed: [], offers: [], missingPages: [] };

    expect(await searchStore(store, { ...book, title: "" })).toEqual(nothing);
    expect(await searchStore(store, { ...book, authors: [] })).toEqual(nothing);
    expect(fetchDocument).not.toHaveBeenCalled();
  });

  it("rejects when the search can't be loaded", async () => {
    vi.mocked(fetchDocument).mockRejectedValue(new Error("HTTP 429"));
    await expect(searchStore(freshStore(), book)).rejects.toThrow("HTTP 429");
  });

  describe("remembering searches", () => {
    it("searches a store only once for a book", async () => {
      vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
      const store = freshStore();

      const first = await searchStore(store, book);
      const second = await searchStore(store, book);

      expect(second).toEqual(first);
      expect(fetchDocument).toHaveBeenCalledTimes(1);
    });

    it("doesn't search again from another edition's page", async () => {
      vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
      const store = freshStore();

      await searchStore(store, book);
      await searchStore(store, { ...book, slug: "good-omens-1" });

      expect(fetchDocument).toHaveBeenCalledTimes(1);
    });

    it("remembers a search that found nothing", async () => {
      vi.mocked(fetchDocument).mockResolvedValue(listing());
      const store = freshStore();

      await searchStore(store, book);
      expect(await searchStore(store, book)).toEqual({
        listed: [],
        offers: [],
        missingPages: [],
      });
      expect(fetchDocument).toHaveBeenCalledTimes(1);
    });

    it("searches again after a search that failed", async () => {
      const store = freshStore();
      vi.mocked(fetchDocument).mockRejectedValueOnce(new Error("HTTP 429"));
      await expect(searchStore(store, book)).rejects.toThrow("HTTP 429");

      vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
      expect(slugsOf(await searchStore(store, book))).toEqual(["good-omens-1"]);
    });

    it("searches each book separately", async () => {
      vi.mocked(fetchDocument).mockResolvedValue(listing());
      const store = freshStore();

      await searchStore(store, book);
      await searchStore(store, {
        ...book,
        title: "Other",
        authors: ["Someone"],
      });

      expect(fetchDocument).toHaveBeenCalledTimes(2);
    });
  });
});

describe("searching every page of the results", () => {
  const item = (slug: string, format = "ebook") => ({
    path: `/pl/en/${format}/${slug}`,
    title: "Good Omens",
    price: "1,00 zł",
  });
  const query = "?query=Good%20Omens%20Neil%20Gaiman%20Terry%20Pratchett";
  const pagesRequested = () =>
    vi
      .mocked(fetchDocument)
      .mock.calls.map(
        ([url]) => String(url).match(/pagenumber=(\d+)/)?.[1] ?? "1",
      );

  beforeEach(() => {
    vi.mocked(fetchDocument).mockReset();
    vi.mocked(guardedSearch).mockClear();
    vi.mocked(blockSearches).mockClear();
  });

  it("reads as many pages as the results have, and puts them together", async () => {
    vi.mocked(fetchDocument).mockImplementation(async (url) => {
      const page = String(url).match(/pagenumber=(\d+)/)?.[1] ?? "1";
      return page === "1"
        ? resultsPage([item("good-omens-1")], 30)
        : page === "2"
          ? resultsPage([item("good-omens-10", "audiobook")])
          : resultsPage([item("good-omens-2")]);
    });
    const store = freshStore();

    const search = await searchStore(store, book);

    expect(pagesRequested()).toEqual(["1", "2", "3"]);
    expect(fetchDocument).toHaveBeenCalledWith(
      `https://www.kobo.com/${store}/en/search${query}&pagenumber=3`,
    );
    expect(search.listed).toEqual([
      "good-omens-1",
      "good-omens-10",
      "good-omens-2",
    ]);
    expect(slugsOf(search)).toEqual([
      "good-omens-1",
      "good-omens-2",
      "good-omens-10",
    ]);
  });

  it("reads one page when the results fit on it, or don't say how many there are", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      resultsPage([item("good-omens-1")], 12),
    );
    await searchStore(freshStore(), book);
    expect(pagesRequested()).toEqual(["1"]);

    vi.mocked(fetchDocument).mockReset();
    vi.mocked(fetchDocument).mockResolvedValue(resultsPage([item("a")]));
    await searchStore(freshStore(), book);
    expect(pagesRequested()).toEqual(["1"]);
  });

  it("asks for the later pages together, not one after the other", async () => {
    const release: (() => void)[] = [];
    vi.mocked(fetchDocument).mockImplementation((url) => {
      const page = String(url).match(/pagenumber=(\d+)/)?.[1] ?? "1";
      if (page === "1") return Promise.resolve(resultsPage([item("a")], 36));
      return new Promise((resolve) =>
        release.push(() => resolve(resultsPage([item(`b${page}`)]))),
      );
    });

    const searching = searchStore(freshStore(), book);
    await vi.waitFor(() => expect(pagesRequested()).toEqual(["1", "2", "3"]));
    for (const done of release) done();

    expect(slugsOf(await searching)).toEqual(["a", "b2", "b3"]);
  });

  it("is one turn in the search guard, however many pages it has", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(resultsPage([item("a")], 36));

    await searchStore(freshStore(), book);

    expect(fetchDocument).toHaveBeenCalledTimes(3);
    expect(guardedSearch).toHaveBeenCalledTimes(1);
  });

  it("lists an edition once when two pages both show it", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      resultsPage([item("good-omens-1")], 24),
    );

    expect(slugsOf(await searchStore(freshStore(), book))).toEqual([
      "good-omens-1",
    ]);
  });

  it("never reads more than ten pages of one store's results", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      resultsPage([item("good-omens-1")], 5000),
    );

    await searchStore(freshStore(), book);

    expect(fetchDocument).toHaveBeenCalledTimes(10);
  });

  describe("when a page can't be read", () => {
    const failOnPage = (failing: number, error: Error) =>
      vi.mocked(fetchDocument).mockImplementation(async (url) => {
        const page = Number(String(url).match(/pagenumber=(\d+)/)?.[1] ?? 1);
        if (page === failing) throw error;
        return page === 1
          ? resultsPage([item("a")], 36)
          : resultsPage([item(`b${page}`)]);
      });

    it("keeps what the other pages hold, and says which page is missing", async () => {
      failOnPage(2, new LookupError("timeout"));

      const search = await searchStore(freshStore(), book);

      expect(slugsOf(search)).toEqual(["a", "b3"]);
      expect(search.listed).toEqual(["a", "b3"]);
      expect(search.missingPages).toEqual([2]);
    });

    it("remembers the partial search, so it isn't searched again today", async () => {
      failOnPage(3, new LookupError("network"));
      const store = freshStore();

      await searchStore(store, book);
      const again = await searchStore(store, book);

      expect(fetchDocument).toHaveBeenCalledTimes(3);
      expect(slugsOf(again)).toEqual(["a", "b2"]);
      expect(again.missingPages).toEqual([3]);
    });

    it("says no page is missing when all of them were read", async () => {
      vi.mocked(fetchDocument).mockResolvedValue(resultsPage([item("a")], 24));

      expect((await searchStore(freshStore(), book)).missingPages).toEqual([]);
    });

    it("tells the guard when Kobo refused a page, so no more searches are sent", async () => {
      failOnPage(2, new LookupError("blocked", "HTTP 429"));

      const search = await searchStore(freshStore(), book);

      expect(blockSearches).toHaveBeenCalledTimes(1);
      expect(slugsOf(search)).toEqual(["a", "b3"]);
    });

    it("doesn't tell the guard about a page that merely failed", async () => {
      failOnPage(2, new LookupError("timeout"));

      await searchStore(freshStore(), book);

      expect(blockSearches).not.toHaveBeenCalled();
    });

    it("rejects when the first page can't be read: there is nothing to show", async () => {
      const store = freshStore();
      vi.mocked(fetchDocument).mockRejectedValueOnce(
        new LookupError("timeout"),
      );
      await expect(searchStore(store, book)).rejects.toMatchObject({
        kind: "timeout",
      });

      vi.mocked(fetchDocument).mockResolvedValue(resultsPage([item("a")]));
      expect(slugsOf(await searchStore(store, book))).toEqual(["a"]);
    });
  });
});

describe("searching through the search guard", () => {
  beforeEach(() => {
    vi.mocked(fetchDocument).mockReset();
    vi.mocked(guardedSearch).mockClear();
  });

  it("sends a search through the guard", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));

    await searchStore(freshStore(), book);

    expect(guardedSearch).toHaveBeenCalledTimes(1);
  });

  it("doesn't bother the guard for a search it remembers", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
    const store = freshStore();

    await searchStore(store, book);
    await searchStore(store, book);

    expect(guardedSearch).toHaveBeenCalledTimes(1);
  });

  it("fails the store when the guard refuses, without searching", async () => {
    vi.mocked(guardedSearch).mockRejectedValueOnce(new LookupError("blocked"));

    await expect(searchStore(freshStore(), book)).rejects.toMatchObject({
      kind: "blocked",
    });
    expect(fetchDocument).not.toHaveBeenCalled();
  });

  it("searches again once the guard lets it", async () => {
    const store = freshStore();
    vi.mocked(guardedSearch).mockRejectedValueOnce(new LookupError("blocked"));
    await expect(searchStore(store, book)).rejects.toThrow();

    vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
    expect(slugsOf(await searchStore(store, book))).toEqual(["good-omens-1"]);
  });
});

describe("knownOffers", () => {
  const other: Book = {
    ...book,
    title: "Neverwhere",
    authors: ["Neil Gaiman"],
    slug: "neverwhere",
  };

  beforeEach(() => {
    vi.mocked(fetchDocument).mockReset();
  });

  it("lists the editions that searches in any store have found", async () => {
    vi.mocked(fetchDocument).mockResolvedValueOnce(
      listing("good-omens-1", "good-omens"),
    );
    await searchStore(freshStore(), other);
    await searchStore(freshStore(), book);

    vi.mocked(fetchDocument).mockResolvedValueOnce(listing("good-omens-2"));
    await searchStore(freshStore(), book);

    expect(knownOffers(book).map((offer) => offer.slug)).toEqual(
      expect.arrayContaining(["good-omens-1", "good-omens", "good-omens-2"]),
    );
  });

  it("brings the label and price each edition was listed with", async () => {
    vi.mocked(fetchDocument).mockResolvedValueOnce(
      resultsPage([
        {
          path: "/pl/en/ebook/labelled",
          title: "Labelled Book",
          price: "9,99 zł",
          year: "2018",
        },
      ]),
    );
    const labelled: Book = { ...book, title: "Labelled Book" };
    await searchStore(freshStore(), labelled);

    expect(knownOffers(labelled)).toEqual([
      { slug: "labelled", format: "ebook", label: "2018", price: "9,99 zł" },
    ]);
  });

  it("only counts editions in the book's own medium", async () => {
    const audiobookBook: Book = { ...book, title: "Good Omens Audio" };
    vi.mocked(fetchDocument).mockResolvedValueOnce(
      resultsPage([
        {
          path: "/pl/en/audiobook/audio-1",
          title: "Good Omens Audio",
          price: "99,00 zł",
        },
        {
          path: "/pl/en/ebook/ebook-1",
          title: "Good Omens Audio",
          price: "9,00 zł",
        },
      ]),
    );
    await searchStore(freshStore(), audiobookBook);

    expect(knownOffers(audiobookBook).map((offer) => offer.slug)).toEqual([
      "ebook-1",
    ]);
  });

  it("knows nothing about a book that wasn't searched", () => {
    expect(knownOffers({ ...book, title: "Never Searched" })).toEqual([]);
  });

  it("knows nothing about a book that can't be searched", () => {
    expect(knownOffers({ ...book, title: "" })).toEqual([]);
  });
});
