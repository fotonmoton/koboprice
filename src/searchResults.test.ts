// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { Book } from "./book";
import type { SearchResult } from "./searchResults";
import { bookKey, isSameBook, parseSearchResults } from "./searchResults";

const page = (html: string) =>
  new DOMParser().parseFromString(html, "text/html");

// A search result as kobo.com renders it (trimmed from a real page,
// 2026-11-28): the product appears once per screen size, with the title link
// and the author links in each, plus links to related products (e.g. the
// audiobook of an ebook) that are not results themselves.
const result = (
  path: string,
  title: string,
  authors: string[],
  related?: string,
  narrator?: string,
) => {
  const inner = `
    <a data-testid="title" href="https://www.kobo.com${path}?sId=abc&cPos=1">${title}</a>
    <div data-testid="authors">${authors
      .map(
        (a) =>
          `<a href="/author/${a.toLowerCase().replace(/\W+/g, "-")}">${a}</a>`,
      )
      .join(", ")}</div>
    ${narrator ? `<p>Narrated by <a href="/author/${narrator.toLowerCase().replace(/\W+/g, "-")}">${narrator}</a></p>` : ""}
    ${related ? `<p data-testid="book-card-related-item">also available as <a data-testid="book-card-related-item-link" href="${related}">audiobook</a></p>` : ""}`;
  return `
    <div data-testid="book-card-search-result-items">
      <div data-testid="search-result-widget">
        <div data-testid="book-card-mobile">${inner}</div>
        <div data-testid="book-card-desktop">${inner}</div>
      </div>
    </div>`;
};

const results = page(`
  <main>
    ${result("/pl/en/ebook/good-omens-1", "Good Omens", ["Neil Gaiman", "Terry Pratchett"], "/pl/en/audiobook/good-omens-7")}
    ${result("/pl/en/ebook/good-omens", "Good Omens", ["Neil Gaiman", "Terry Pratchett"])}
    ${result("/pl/en/audiobook/good-omens-10", "Good Omens", ["Neil Gaiman", "Terry Pratchett"])}
    ${result("/pl/en/ebook/good-omens-book-analysis", "Good Omens by Terry Pratchett and Neil Gaiman (Book Analysis)", ["Bright Summaries"])}
  </main>`);

describe("parseSearchResults", () => {
  it("returns each product once, in the order shown", () => {
    expect(parseSearchResults(results).map((r) => r.slug)).toEqual([
      "good-omens-1",
      "good-omens",
      "good-omens-10",
      "good-omens-book-analysis",
    ]);
  });

  it("reads format, title and all the authors of each result", () => {
    expect(parseSearchResults(results)[2]).toEqual({
      format: "audiobook",
      slug: "good-omens-10",
      title: "Good Omens",
      authors: ["Neil Gaiman", "Terry Pratchett"],
    });
  });

  it("keeps each result's own authors", () => {
    expect(parseSearchResults(results)[3].authors).toEqual([
      "Bright Summaries",
    ]);
  });

  it("doesn't treat related-product links as results", () => {
    const slugs = parseSearchResults(results).map((r) => r.slug);
    expect(slugs).not.toContain("good-omens-7");
  });

  it("ignores links that aren't books", () => {
    const html = page(
      `<a data-testid="title" href="/us/en/series/foo">A Series</a>`,
    );
    expect(parseSearchResults(html)).toEqual([]);
  });

  it("reads the authors from their own block, not a narrator linked elsewhere in the result", () => {
    const html = page(
      result(
        "/pl/en/audiobook/some-book-2",
        "Some Book",
        ["Ann Author"],
        undefined,
        "Nick Narrator",
      ),
    );
    expect(parseSearchResults(html)[0].authors).toEqual(["Ann Author"]);
  });

  it("falls back to every author link in a result without an authors block", () => {
    const html = page(`
      <div>
        <a data-testid="title" href="/pl/en/ebook/some-book">Some Book</a>
        <p><a href="/author/ann-author">Ann Author</a></p>
      </div>`);
    expect(parseSearchResults(html)[0].authors).toEqual(["Ann Author"]);
  });

  it("copes with a page without results", () => {
    expect(parseSearchResults(page("<main>No results</main>"))).toEqual([]);
  });
});

describe("isSameBook", () => {
  const book: Book = {
    format: "ebook",
    slug: "good-omens",
    language: "en",
    title: "Good Omens",
    authors: ["Neil Gaiman", "Terry Pratchett"],
  };
  const candidate = (patch: Partial<SearchResult> = {}): SearchResult => ({
    format: "ebook",
    slug: "good-omens-1",
    title: "Good Omens",
    authors: ["Neil Gaiman", "Terry Pratchett"],
    ...patch,
  });

  it("accepts another edition: same format, title and authors", () => {
    expect(isSameBook(book, candidate())).toBe(true);
  });

  it("ignores case, accents, punctuation and spacing in the title", () => {
    const b = { ...book, title: "Les Misérables: Tome  1" };
    expect(isSameBook(b, candidate({ title: "LES MISERABLES - tome 1" }))).toBe(
      true,
    );
    expect(
      isSameBook(
        { ...book, title: "Foundation's Edge" },
        candidate({ title: "Foundations Edge" }),
      ),
    ).toBe(true);
  });

  it("takes the authors in any order", () => {
    expect(
      isSameBook(
        book,
        candidate({ authors: ["Terry Pratchett", "Neil Gaiman"] }),
      ),
    ).toBe(true);
  });

  it("rejects a different format", () => {
    expect(isSameBook(book, candidate({ format: "audiobook" }))).toBe(false);
  });

  it("rejects a different title, even a longer one that contains it", () => {
    expect(
      isSameBook(book, candidate({ title: "Good Omens Script Book" })),
    ).toBe(false);
    expect(
      isSameBook(
        { ...book, title: "Dune" },
        candidate({ title: "Dune Messiah" }),
      ),
    ).toBe(false);
  });

  it("rejects different, fewer or more authors", () => {
    expect(isSameBook(book, candidate({ authors: ["Bright Summaries"] }))).toBe(
      false,
    );
    expect(isSameBook(book, candidate({ authors: ["Neil Gaiman"] }))).toBe(
      false,
    );
    expect(
      isSameBook(
        book,
        candidate({ authors: [...candidate().authors, "Someone"] }),
      ),
    ).toBe(false);
  });

  it("never matches when the page's title or authors are unknown", () => {
    expect(isSameBook({ ...book, title: "" }, candidate({ title: "" }))).toBe(
      false,
    );
    expect(
      isSameBook({ ...book, authors: [] }, candidate({ authors: [] })),
    ).toBe(false);
  });
});

describe("bookKey", () => {
  const book: Book = {
    format: "ebook",
    slug: "good-omens",
    language: "en",
    title: "Good Omens",
    authors: ["Neil Gaiman", "Terry Pratchett"],
  };

  it("is the same for every edition of a book, whatever its page", () => {
    expect(bookKey({ ...book, slug: "good-omens-1", language: "pl" })).toBe(
      bookKey(book),
    );
  });

  it("ignores case, punctuation and the order of the authors", () => {
    expect(
      bookKey({
        ...book,
        title: "GOOD  OMENS!",
        authors: ["Terry Pratchett", "Neil Gaiman"],
      }),
    ).toBe(bookKey(book));
  });

  it("tells books and formats apart", () => {
    expect(bookKey({ ...book, title: "Neverwhere" })).not.toBe(bookKey(book));
    expect(bookKey({ ...book, authors: ["Neil Gaiman"] })).not.toBe(
      bookKey(book),
    );
    expect(bookKey({ ...book, format: "audiobook" })).not.toBe(bookKey(book));
  });

  it("is null when the title or authors are unknown", () => {
    expect(bookKey({ ...book, title: "" })).toBeNull();
    expect(bookKey({ ...book, authors: [] })).toBeNull();
  });
});
