import type { Book } from "./book";
import { searchPageUrl } from "./book";
import { cacheSearch, getKnownOffers, getSearch } from "./cache";
import { fetchDocument } from "./fetchDocument";
import type { EditionOffer } from "./offers";
import { offersOf } from "./offers";
import { guardedSearch } from "./searchGuard";
import { bookKey, isSameWork, parseSearchResults } from "./searchResults";

// What a store's search for a book found.
export type StoreSearch = {
  // every result that is the same book, in any medium, priced or not
  listed: string[];
  // the ones the store sells, see offersOf
  offers: EditionOffer[];
};

// Searches `store` for the book's title and authors. A store is searched once a
// day for a book. Searches go through the search guard. Rejects when the
// search can't be loaded.
export const searchStore = async (
  store: string,
  book: Book,
): Promise<StoreSearch> => {
  const key = bookKey(book);
  if (!key) return { listed: [], offers: [] };

  const cached = getSearch(key, store);
  if (cached) return cached;

  const query = [book.title, ...book.authors].join(" ");
  const page = await guardedSearch(() =>
    fetchDocument(searchPageUrl(store, book.language, query)),
  );

  const results = page ? parseSearchResults(page) : [];
  const search = {
    listed: results
      .filter((result) => isSameWork(book, result))
      .map((result) => result.slug),
    offers: offersOf(book, results),
  };

  cacheSearch(key, store, search);

  return search;
};

// Editions of `book` (in its own medium) that searches in other stores have
// already turned up. Editions are the same everywhere, so another store is
// likely to sell one.
export const knownEditions = (book: Book): string[] => {
  const key = bookKey(book);

  return key
    ? getKnownOffers(key)
        .filter((offer) => offer.format === book.format)
        .map((offer) => offer.slug)
    : [];
};
