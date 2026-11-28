import type { Book } from "./book";
import { searchPageUrl } from "./book";
import type { CachedSearch } from "./cache";
import { cacheSearch, getKnownOffers, getSearch } from "./cache";
import { fetchDocument } from "./fetchDocument";
import { LookupError } from "./lookupError";
import type { EditionOffer } from "./offers";
import { offersOf } from "./offers";
import { blockSearches, guardedSearch } from "./searchGuard";
import {
  bookKey,
  isSameWork,
  parseSearchResults,
  resultPages,
} from "./searchResults";

// What a store's search for a book found: the editions it listed (any medium,
// priced or not), the offers it sells, and the pages that couldn't be read.
export type StoreSearch = CachedSearch;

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
  if (!key) return { listed: [], offers: [], missingPages: [] };

  const cached = getSearch(key, store);
  if (cached) return cached;

  const query = [book.title, ...book.authors].join(" ");
  const pageUrl = (page: number) =>
    searchPageUrl(store, book.language, query, page);

  const { pages, missingPages } = await guardedSearch(async () => {
    const first = await fetchDocument(pageUrl(1));
    if (!first) return { pages: [], missingPages: [] };

    const count = Math.min(resultPages(first), MAX_PAGES);
    const later = await Promise.allSettled(
      Array.from({ length: count - 1 }, (_, i) =>
        fetchDocument(pageUrl(i + 2)),
      ),
    );

    const pages = [first];
    const missingPages: number[] = [];

    later.forEach((outcome, i) => {
      if (outcome.status === "fulfilled") {
        if (outcome.value) pages.push(outcome.value);
        return;
      }

      missingPages.push(i + 2);
      // the guard learns of a refusal from a search that throws; this one
      // doesn't, because the pages that were read are used
      if (
        outcome.reason instanceof LookupError &&
        outcome.reason.kind === "blocked"
      ) {
        blockSearches();
      }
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
  const search = {
    listed: results
      .filter((result) => isSameWork(book, result))
      .map((result) => result.slug),
    offers: offersOf(book, results),
    missingPages,
  };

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
