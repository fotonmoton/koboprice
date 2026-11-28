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

// the results of a store's search for Foundation (Worldwide, 2026-11-28)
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
  series: "The Foundation Trilogy",
});
const classic = result({
  slug: "foundation-5",
  price: "$8.49 USD",
  year: "2004",
  series: "Foundation",
});
const brick = result({
  format: "audiobook",
  slug: "foundation-apple-series-tie-in-edition",
  price: "$22.00 USD",
  year: "2010",
  series: "Foundation",
  narrators: ["Scott Brick"],
  abridgement: "Unabridged",
  length: "8 hours 38 min",
});
const hope = result({
  format: "audiobook",
  slug: "foundation-the-greatest-science-fiction-series",
  price: "$19.86 USD",
  narrators: ["William Hope"],
  abridgement: "Unabridged",
  length: "8 hours 56 min",
});

describe("editionLabel", () => {
  it("tells an ebook by its year and series", () => {
    expect(editionLabel(trilogy)).toBe("2018 · The Foundation Trilogy");
    expect(editionLabel(classic)).toBe("2004 · Foundation");
  });

  it("uses what an ebook has when it lacks the year or the series", () => {
    expect(editionLabel(result({ year: "2018" }))).toBe("2018");
    expect(editionLabel(result({ series: "Dune" }))).toBe("Dune");
  });

  it("tells an audiobook by its narrators, length and whether it is abridged", () => {
    expect(editionLabel(brick)).toBe("Scott Brick · 8 h 38 min · Unabridged");
    expect(
      editionLabel(
        result({
          format: "audiobook",
          narrators: ["Scott Brick", "Jane Doe"],
          length: "1 hour 5 min",
        }),
      ),
    ).toBe("Scott Brick, Jane Doe · 1 h 5 min");
  });

  it("leaves a length in another language as it is", () => {
    expect(
      editionLabel(result({ format: "audiobook", length: "8 Std. 38 Min." })),
    ).toBe("8 Std. 38 Min.");
  });

  it("falls back to the year, then to a plain word", () => {
    expect(editionLabel(result({ format: "audiobook", year: "2010" }))).toBe(
      "2010",
    );
    expect(editionLabel(result({ format: "audiobook" }))).toBe("Edition");
    expect(editionLabel(result({}))).toBe("Edition");
  });
});

describe("offersOf", () => {
  it("lists the editions the store sells with their prices and labels", () => {
    expect(offersOf(book, [trilogy, classic])).toEqual([
      {
        slug: "foundation-the-foundation-trilogy-book-1-1",
        format: "ebook",
        label: "2018 · The Foundation Trilogy",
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

  it("skips an edition the store lists without a price", () => {
    const unsold = result({ slug: "foundation-1", year: "2018" });

    expect(offersOf(book, [unsold, classic]).map((o) => o.slug)).toEqual([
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
