import type { Book, BookFormat } from "./book";
import type { SearchResult } from "./searchResults";
import { isSameWork } from "./searchResults";

// One thing a store sells that is the book: an edition in a medium.
export type EditionOffer = {
  // identifies the edition in the store's address
  slug: string;
  format: BookFormat;
  // what sets this edition apart from the others, e.g. "2018 · Foundation"
  label: string;
  // as the store shows it
  price: string;
};

// Editions of a book are told apart by what a result shows: when it came out,
// and its title.
export const editionLabel = (result: SearchResult) =>
  [result.year, result.title].filter(Boolean).join(" · ") || "Edition";

// The offers a store's search results hold for `book`: its editions in either
// medium that the results give a price.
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
