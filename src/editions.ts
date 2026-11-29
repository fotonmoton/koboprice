import type { Book } from "./book";
import { searchPageUrl } from "./book";
import { cacheSearch, getKnownOffers, getSearch } from "./cache";
import type { EditionOffer } from "./offers";
import { offersOf } from "./offers";
import { guardedSearch } from "./searchGuard";
import { bookKey, parseSearchResults, resultPages } from "./searchResults";

// What a store's search for a book found.
export type StoreSearch = {
  // the editions of the book the store prices, in either medium
  offers: EditionOffer[];
  // pages of the results that couldn't be read (so the offers above may lack
  // what was on them); empty when the search is complete
  missingPages: number[];
};

// A search has as many pages as it has results, 12 to a page. This is a safety
// limit, so that a page count that is misread, or a title that matches a great
// deal, can't turn into hundreds of requests for one store.
const MAX_PAGES = 10;

// Searches `store` for the book's title and authors, on every page of results.
// A store is searched once a day for a book. All the pages of one store are
// one turn in the search guard: they are fetched together, and the guard keeps
// the stores apart.
//
// Rejects only when the first page can't be read: there is nothing to show
// then. When a later page can't be read, what the other pages hold is kept
// (and remembered), and the pages that are missing are said in `missingPages`.
export const searchStore = async (
  store: string,
  book: Book,
): Promise<StoreSearch> => {
  const key = bookKey(book);
  if (!key) return { offers: [], missingPages: [] };

  const cached = getSearch(key, store);
  if (cached) return cached;

  const query = [book.title, ...book.authors].join(" ");
  const pageUrl = (page: number) =>
    searchPageUrl(store, book.language, query, page);

  const { pages, missingPages } = await guardedSearch(async (fetchPage) => {
    const first = await fetchPage(pageUrl(1));
    if (!first) return { pages: [], missingPages: [] };

    const count = Math.min(resultPages(first), MAX_PAGES);
    const later = await Promise.allSettled(
      Array.from({ length: count - 1 }, (_, i) => fetchPage(pageUrl(i + 2))),
    );

    const pages = [first];
    const missingPages: number[] = [];

    later.forEach((outcome, i) => {
      if (outcome.status === "rejected") missingPages.push(i + 2);
      else if (outcome.value) pages.push(outcome.value);
    });

    return { pages, missingPages };
  });

  const results = [
    ...new Map(
      pages
        .flatMap((page) => parseSearchResults(page))
        .map((result) => [result.slug, result]),
    ).values(),
  ];
  const search = { offers: offersOf(book, results), missingPages };

  cacheSearch(key, store, search);

  return search;
};

// The offers for `book` (in its own medium) that searches in other stores have
// already turned up, one per edition. Editions are the same everywhere, so
// another store is likely to sell one.
export const knownOffers = (book: Book): EditionOffer[] => {
  const key = bookKey(book);

  return key
    ? getKnownOffers(key).filter((offer) => offer.format === book.format)
    : [];
};
