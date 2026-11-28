// @vitest-environment happy-dom
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Book } from "./book";
import { findEditions, knownEditions } from "./editions";
import { fetchDocument } from "./fetchDocument";
import { LookupError } from "./lookupError";
import { guardedSearch } from "./searchGuard";

vi.mock("./fetchDocument", () => ({ fetchDocument: vi.fn() }));
// the guard has its own tests; here it just runs the search
vi.mock("./searchGuard", () => ({
  guardedSearch: vi.fn((search: () => unknown) => search()),
}));

const book: Book = {
  format: "ebook",
  slug: "good-omens",
  language: "en",
  title: "Good Omens",
  authors: ["Neil Gaiman", "Terry Pratchett"],
};

const authors = `<a href="/author/neil-gaiman">Neil Gaiman</a> <a href="/author/terry-pratchett">Terry Pratchett</a>`;

const resultsPage = (
  items: { path: string; title: string; authors?: string }[],
) =>
  new DOMParser().parseFromString(
    items
      .map(
        (i) => `
          <div>
            <a data-testid="title" href="${i.path}">${i.title}</a>
            <div>${i.authors ?? authors}</div>
          </div>`,
      )
      .join(""),
    "text/html",
  );

const listing = (...slugs: string[]) =>
  resultsPage(
    slugs.map((slug) => ({
      path: `/pl/en/ebook/${slug}`,
      title: "Good Omens",
    })),
  );

// Searches are remembered for the day, so each test searches its own store.
let counter = 0;
const freshStore = () => `store${counter++}`;

describe("findEditions", () => {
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

    await findEditions(store, book);

    expect(fetchDocument).toHaveBeenCalledWith(
      `https://www.kobo.com/${store}/en/search?query=Good%20Omens%20Neil%20Gaiman%20Terry%20Pratchett`,
    );
  });

  it("returns the slugs of the editions of this book", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      listing("good-omens-1", "good-omens"),
    );

    expect(await findEditions(freshStore(), book)).toEqual([
      "good-omens-1",
      "good-omens",
    ]);
  });

  it("leaves out other formats, other titles and other authors", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      resultsPage([
        { path: "/pl/en/audiobook/good-omens-10", title: "Good Omens" },
        {
          path: "/pl/en/ebook/good-omens-script-book",
          title: "Good Omens Script Book",
        },
        {
          path: "/pl/en/ebook/good-omens-analysis",
          title: "Good Omens",
          authors: `<a href="/author/bright-summaries">Bright Summaries</a>`,
        },
        { path: "/pl/en/ebook/good-omens-1", title: "Good Omens" },
      ]),
    );

    expect(await findEditions(freshStore(), book)).toEqual(["good-omens-1"]);
  });

  it("finds nothing when the search page doesn't exist", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(null);
    expect(await findEditions(freshStore(), book)).toEqual([]);
  });

  it("doesn't search for a book whose title or authors are unknown", async () => {
    const store = freshStore();

    expect(await findEditions(store, { ...book, title: "" })).toEqual([]);
    expect(await findEditions(store, { ...book, authors: [] })).toEqual([]);
    expect(fetchDocument).not.toHaveBeenCalled();
  });

  it("rejects when the search can't be loaded", async () => {
    vi.mocked(fetchDocument).mockRejectedValue(new Error("HTTP 429"));
    await expect(findEditions(freshStore(), book)).rejects.toThrow("HTTP 429");
  });

  describe("remembering searches", () => {
    it("searches a store only once for a book", async () => {
      vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
      const store = freshStore();

      const first = await findEditions(store, book);
      const second = await findEditions(store, book);

      expect(second).toEqual(first);
      expect(fetchDocument).toHaveBeenCalledTimes(1);
    });

    it("doesn't search again from another edition's page", async () => {
      vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
      const store = freshStore();

      await findEditions(store, book);
      await findEditions(store, { ...book, slug: "good-omens-1" });

      expect(fetchDocument).toHaveBeenCalledTimes(1);
    });

    it("remembers a search that found nothing", async () => {
      vi.mocked(fetchDocument).mockResolvedValue(listing());
      const store = freshStore();

      await findEditions(store, book);
      expect(await findEditions(store, book)).toEqual([]);
      expect(fetchDocument).toHaveBeenCalledTimes(1);
    });

    it("searches again after a search that failed", async () => {
      const store = freshStore();
      vi.mocked(fetchDocument).mockRejectedValueOnce(new Error("HTTP 429"));
      await expect(findEditions(store, book)).rejects.toThrow("HTTP 429");

      vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
      expect(await findEditions(store, book)).toEqual(["good-omens-1"]);
    });

    it("searches each book separately", async () => {
      vi.mocked(fetchDocument).mockResolvedValue(listing());
      const store = freshStore();

      await findEditions(store, book);
      await findEditions(store, {
        ...book,
        title: "Other",
        authors: ["Someone"],
      });

      expect(fetchDocument).toHaveBeenCalledTimes(2);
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

    await findEditions(freshStore(), book);

    expect(guardedSearch).toHaveBeenCalledTimes(1);
  });

  it("doesn't bother the guard for a search it remembers", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
    const store = freshStore();

    await findEditions(store, book);
    await findEditions(store, book);

    expect(guardedSearch).toHaveBeenCalledTimes(1);
  });

  it("fails the store when the guard refuses, without searching", async () => {
    vi.mocked(guardedSearch).mockRejectedValueOnce(new LookupError("blocked"));

    await expect(findEditions(freshStore(), book)).rejects.toMatchObject({
      kind: "blocked",
    });
    expect(fetchDocument).not.toHaveBeenCalled();
  });

  it("searches again once the guard lets it", async () => {
    const store = freshStore();
    vi.mocked(guardedSearch).mockRejectedValueOnce(new LookupError("blocked"));
    await expect(findEditions(store, book)).rejects.toThrow();

    vi.mocked(fetchDocument).mockResolvedValue(listing("good-omens-1"));
    expect(await findEditions(store, book)).toEqual(["good-omens-1"]);
  });
});

describe("knownEditions", () => {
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
    await findEditions(freshStore(), other);
    await findEditions(freshStore(), book);

    vi.mocked(fetchDocument).mockResolvedValueOnce(listing("good-omens-2"));
    await findEditions(freshStore(), book);

    expect(knownEditions(book)).toEqual(
      expect.arrayContaining(["good-omens-1", "good-omens", "good-omens-2"]),
    );
  });

  it("knows nothing about a book that wasn't searched", () => {
    expect(knownEditions({ ...book, title: "Never Searched" })).toEqual([]);
  });

  it("knows nothing about a book that can't be searched", () => {
    expect(knownEditions({ ...book, title: "" })).toEqual([]);
  });
});
