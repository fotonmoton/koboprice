// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { Book } from "./book";
import type { SearchResult } from "./searchResults";
import {
  bookKey,
  isSameBook,
  isSameWork,
  parseSearchResults,
  resultPages,
} from "./searchResults";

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

// What a result shows besides its title, as kobo.com renders it (trimmed from
// real pages, 2026-11-28): the price in a span next to its "Price" label, the
// year and language, the series, and for an audiobook the narrator, whether
// it is abridged and how long it is.
const detailed = (path: string, details: string) => `
  <div data-testid="book-card-search-result-items">
    <div data-testid="search-result-widget">
      <a data-testid="title" href="https://www.kobo.com${path}?sId=abc">Foundation</a>
      <div data-testid="authors"><a href="/author/isaac-asimov">Isaac Asimov</a></div>
      ${details}
    </div>
  </div>`;

const ebookDetails = `
  <dl><div>
    <dt data-testid="series-product-type-and-number">Book 1 - </dt>
    <dd data-testid="series-product-type-and-number"><a data-testid="book-attribute-link" href="series/the-foundation-trilogy-1">The Foundation Trilogy</a></dd>
  </div></dl>
  <div>
    <div data-testid="book-card-pulication-year"><p>2018</p></div>
    <div data-testid="book-card-language-iso"><span>・</span><p>EN</p></div>
  </div>
  <div data-testid="e32aaa0f-pricing">
    <div><div><span><span>Price</span>37,89&nbsp;zł</span></div>
    <div><button data-testid="e32aaa0f-pricing-add-to-cart">Add to cart</button></div></div>
  </div>`;

const audiobookDetails = `
  <dl><div>
    <dt data-testid="narrators">Narrated by</dt>
    <dd><a data-testid="book-attribute-link" href="https://www.kobo.com/us/en/author/scott-brick">Scott Brick</a>, <a href="https://www.kobo.com/us/en/author/jane-doe">Jane Doe</a></dd>
  </div></dl>
  <div>
    <div data-testid="audiobook-type"><p>Unabridged</p><span>・</span><p>8 hours 38 min</p></div>
    <div data-testid="book-card-pulication-year"><span>・</span><p>2010</p></div>
    <div data-testid="book-card-language-iso"><span>・</span><p>EN</p></div>
  </div>
  <div data-testid="7a8727d0-pricing">
    <div><div><span><span>Price</span>$22.99 USD</span></div></div>
  </div>`;

describe("parseSearchResults details", () => {
  it("reads an ebook's price, year, language and series", () => {
    const [ebook] = parseSearchResults(
      page(detailed("/pl/en/ebook/foundation-1", ebookDetails)),
    );

    expect(ebook).toMatchObject({
      price: "37,89 zł",
      year: "2018",
      language: "EN",
      series: "The Foundation Trilogy",
    });
    expect(ebook.narrators).toBeUndefined();
    expect(ebook.length).toBeUndefined();
  });

  it("reads an audiobook's narrators, whether it is abridged and its length", () => {
    const [audiobook] = parseSearchResults(
      page(detailed("/us/en/audiobook/foundation-2", audiobookDetails)),
    );

    expect(audiobook).toMatchObject({
      format: "audiobook",
      price: "$22.99 USD",
      year: "2010",
      language: "EN",
      narrators: ["Scott Brick", "Jane Doe"],
      abridgement: "Unabridged",
      length: "8 hours 38 min",
    });
    expect(audiobook.series).toBeUndefined();
  });

  it("leaves out what a result doesn't show", () => {
    const [bare] = parseSearchResults(
      page(detailed("/pl/en/ebook/foundation-3", "")),
    );

    expect(bare.price).toBeUndefined();
    expect(bare.year).toBeUndefined();
    expect(bare.series).toBeUndefined();
    expect(bare.narrators).toBeUndefined();
  });

  it("reads the price to pay when the result also shows an old price", () => {
    // Australia and Germany, 2026-11-29: a discounted edition shows its old
    // price first, with the amount in a span of its own
    const discounted = (amount: string, old: string) =>
      `<div data-testid="e32aaa0f-pricing"><div><div>
        <span><span>Old Price:</span><span>${old}</span></span>
        <span><span>Price</span>${amount}</span>
      </div><div><button>Add to cart</button></div></div></div>`;

    const [australia] = parseSearchResults(
      page(
        detailed(
          "/au/en/ebook/foundation-5",
          discounted("$8.99 AUD", "$11.99 AUD"),
        ),
      ),
    );
    const [germany] = parseSearchResults(
      page(
        detailed(
          "/de/en/ebook/foundation-6",
          discounted("6,39&nbsp;€", "7,78&nbsp;€"),
        ),
      ),
    );

    expect(australia.price).toBe("$8.99 AUD");
    expect(germany.price).toBe("6,39 €");
  });

  it("reads the price when the label is in another language", () => {
    const [ebook] = parseSearchResults(
      page(
        detailed(
          "/pl/pl/ebook/foundation-4",
          '<div data-testid="x-pricing"><div><span><span>Cena</span>37,89&nbsp;zł</span></div></div>',
        ),
      ),
    );

    expect(ebook.price).toBe("37,89 zł");
  });
});

describe("isSameWork", () => {
  const goodOmens: Book = {
    format: "ebook",
    slug: "good-omens",
    language: "en",
    title: "Good Omens",
    authors: ["Neil Gaiman", "Terry Pratchett"],
  };
  const audiobook = parseSearchResults(results)[2];

  it("matches the same title and authors in the other medium, which isSameBook does not", () => {
    expect(audiobook.format).toBe("audiobook");
    expect(isSameWork(goodOmens, audiobook)).toBe(true);
    expect(isSameBook(goodOmens, audiobook)).toBe(false);
  });

  it("does not match another work", () => {
    const analysis = parseSearchResults(results)[3];

    expect(isSameWork(goodOmens, analysis)).toBe(false);
  });
});

describe("resultPages", () => {
  const line = (text: string) =>
    page(`<main><p data-testid="total-results-search">${text}</p></main>`);

  it("counts the pages from the line above the results", () => {
    expect(resultPages(line("Showing 1 - 12 of 42 Results"))).toBe(4);
    expect(resultPages(line("Showing 1 - 12 of 28 Results"))).toBe(3);
  });

  it("counts a page that is exactly full as one", () => {
    expect(resultPages(line("Showing 1 - 12 of 12 Results"))).toBe(1);
    expect(resultPages(line("Showing 1 - 5 of 5 Results"))).toBe(1);
  });

  it("reads the line in other languages", () => {
    expect(
      resultPages(line("Es werden 1 \u2013 12 von 23 Ergebnissen angezeigt")),
    ).toBe(2);
    expect(resultPages(line("Wyświetlanie 1 \u2013 12 z 30 wyników"))).toBe(3);
  });

  it("reads totals with thousands separators", () => {
    expect(resultPages(line("Showing 1 - 12 of 1,234 Results"))).toBe(103);
    expect(
      resultPages(line("Es werden 1 \u2013 12 von 1.234 Ergebnissen")),
    ).toBe(103);
  });

  it("says one page when there is no line, or it can't be read", () => {
    expect(resultPages(page("<main></main>"))).toBe(1);
    expect(resultPages(line("No results"))).toBe(1);
    expect(resultPages(line("Showing 0 of 0"))).toBe(1);
  });
});
