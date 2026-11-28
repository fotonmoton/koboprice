import type { Book } from "./book";
import { searchPageUrl } from "./book";
import { cacheSearch, getKnownEditions, getSearch } from "./cache";
import { fetchDocument } from "./fetchDocument";
import { guardedSearch } from "./searchGuard";
import { bookKey, isSameBook, parseSearchResults } from "./searchResults";

// Slugs of the editions of `book` that a store lists, found by searching the
// store for the book's title and authors. A store is searched once a day for a
// book. Searches go through the search guard. Rejects when the search can't be
// loaded.
export const findEditions = async (
  store: string,
  book: Book,
): Promise<string[]> => {
  const key = bookKey(book);
  if (!key) return [];

  const cached = getSearch(key, store);
  if (cached) return cached;

  const query = [book.title, ...book.authors].join(" ");
  const page = await guardedSearch(() =>
    fetchDocument(searchPageUrl(store, book.language, query)),
  );

  const slugs = page
    ? parseSearchResults(page)
        .filter((result) => isSameBook(book, result))
        .map((result) => result.slug)
    : [];

  cacheSearch(key, store, slugs);

  return slugs;
};

// Editions of `book` that searches in other stores have already turned up.
// Editions are the same everywhere, so another store is likely to sell one.
export const knownEditions = (book: Book): string[] => {
  const key = bookKey(book);
  return key ? getKnownEditions(key) : [];
};
