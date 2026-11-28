import { describe, expect, it } from "vitest";
import type { Book } from "./book";
import { editionLabel, offersOf } from "./offers";
import type { SearchResult } from "./searchResults";

const book: Book = {
  format: "ebook",
  slug: "foundation-the-foundation-trilogy-book-1-1",
  language: "en",
  title: "Foundation",
  authors: ["Isaac Asimov"],
};

// the results of a store's search for Foundation (Worldwide, 2026-11-29)
const result = (fields: Partial<SearchResult>): SearchResult => ({
  format: "ebook",
  slug: "foundation",
  title: "Foundation",
  authors: ["Isaac Asimov"],
  ...fields,
});

const trilogy = result({
  slug: "foundation-the-foundation-trilogy-book-1-1",
  price: "$5.49 USD",
  year: "2018",
});
const classic = result({
  slug: "foundation-5",
  price: "$8.49 USD",
  year: "2004",
});
const brick = result({
  format: "audiobook",
  slug: "foundation-apple-series-tie-in-edition",
  price: "$22.00 USD",
  year: "2010",
});
const hope = result({
  format: "audiobook",
  slug: "foundation-the-greatest-science-fiction-series",
  price: "$19.86 USD",
  year: "2019",
});

describe("editionLabel", () => {
  it("tells an edition by its year and title, an ebook and an audiobook alike", () => {
    expect(editionLabel(trilogy)).toBe("2018 · Foundation");
    expect(editionLabel(classic)).toBe("2004 · Foundation");
    expect(editionLabel(brick)).toBe("2010 · Foundation");
    expect(editionLabel(hope)).toBe("2019 · Foundation");
  });

  it("leaves out what the result doesn't show", () => {
    expect(editionLabel(result({}))).toBe("Foundation");
    expect(editionLabel(result({ year: "2018" }))).toBe("2018 · Foundation");
  });

  it("falls back to a plain word when it shows nothing at all", () => {
    expect(editionLabel(result({ title: "" }))).toBe("Edition");
  });
});

describe("offersOf", () => {
  it("lists the editions the results price, with their prices and labels", () => {
    expect(offersOf(book, [trilogy, classic])).toEqual([
      {
        slug: "foundation-the-foundation-trilogy-book-1-1",
        format: "ebook",
        label: "2018 · Foundation",
        price: "$5.49 USD",
      },
      {
        slug: "foundation-5",
        format: "ebook",
        label: "2004 · Foundation",
        price: "$8.49 USD",
      },
    ]);
  });

  it("skips an edition whose result has no price", () => {
    const unpriced = result({ slug: "foundation-1", year: "2018" });

    expect(offersOf(book, [unpriced, classic]).map((o) => o.slug)).toEqual([
      "foundation-5",
    ]);
  });

  it("puts the book's own medium first and keeps the store's order within each", () => {
    const offers = offersOf(book, [brick, trilogy, hope, classic]);

    expect(offers.map((o) => [o.format, o.slug])).toEqual([
      ["ebook", "foundation-the-foundation-trilogy-book-1-1"],
      ["ebook", "foundation-5"],
      ["audiobook", "foundation-apple-series-tie-in-edition"],
      ["audiobook", "foundation-the-greatest-science-fiction-series"],
    ]);
  });

  it("puts the audiobooks first for an audiobook page", () => {
    const audiobookPage: Book = { ...book, format: "audiobook" };

    expect(
      offersOf(audiobookPage, [trilogy, brick]).map((o) => o.format),
    ).toEqual(["audiobook", "ebook"]);
  });

  it("skips other books: another title or other authors", () => {
    const sequel = result({ title: "Foundation and Empire", price: "$7.99" });
    const namesake = result({ authors: ["Someone Else"], price: "$2.99" });

    expect(offersOf(book, [sequel, namesake, classic])).toHaveLength(1);
  });

  it("matches the title and authors like a search does: case, accents, order", () => {
    const twoAuthors: Book = {
      ...book,
      title: "Good Omens",
      authors: ["Neil Gaiman", "Terry Pratchett"],
    };
    const same = result({
      title: "good  omens",
      authors: ["Terry Pratchett", "Neil Gaiman"],
      price: "1,00 €",
    });

    expect(offersOf(twoAuthors, [same])).toHaveLength(1);
  });

  it("finds nothing for a book whose title or authors are unknown", () => {
    expect(offersOf({ ...book, title: "" }, [classic])).toEqual([]);
    expect(offersOf({ ...book, authors: [] }, [classic])).toEqual([]);
  });
});
