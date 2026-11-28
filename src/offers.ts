import type { Book, BookFormat } from "./book";
import type { SearchResult } from "./searchResults";
import { isSameWork } from "./searchResults";

// One thing a store sells that is the book: an edition in a medium.
export type EditionOffer = {
  // identifies the edition in the store's address
  slug: string;
  format: BookFormat;
  // what sets this edition apart from the others, e.g. "2018 · The Foundation
  // Trilogy" or "Scott Brick · 8 h 38 min · Unabridged"
  label: string;
  // as the store shows it
  price: string;
};

// "8 hours 38 min" -> "8 h 38 min" (other languages are left as they are)
const shortLength = (length: string | undefined) =>
  length?.replace(/\bhours?\b/g, "h");

// Editions of a book are told apart by what a result shows: for an ebook its
// year and series, for an audiobook who reads it, for how long, and whether
// it is cut down.
export const editionLabel = (result: SearchResult) => {
  const parts =
    result.format === "audiobook"
      ? [
          result.narrators?.join(", "),
          shortLength(result.length),
          result.abridgement,
        ]
      : [result.year, result.series];

  return parts.filter(Boolean).join(" · ") || result.year || "Edition";
};

// The offers a store's search results hold for `book`: its editions in either
// medium that the store sells (a result without a price isn't sold there).
// The medium of `book` comes first; within each medium the store's own order
// is kept.
export const offersOf = (
  book: Book,
  results: SearchResult[],
): EditionOffer[] => {
  const offers = results
    .filter((result) => isSameWork(book, result) && result.price)
    .map((result) => ({
      slug: result.slug,
      format: result.format,
      label: editionLabel(result),
      price: result.price ?? "",
    }));

  const otherMedium = (offer: EditionOffer) => offer.format !== book.format;

  return offers.sort((a, b) => Number(otherMedium(a)) - Number(otherMedium(b)));
};
