import type { Book } from "./book";
import { searchPageUrl } from "./book";
import { fetchDocument } from "./fetchDocument";
import { isSameBook, parseSearchResults } from "./searchResults";

// Slugs of the editions of `book` that a store lists, found by searching the
// store for the book's title and authors. Rejects when the search can't be
// loaded.
export const findEditions = async (
  store: string,
  book: Book,
): Promise<string[]> => {
  if (!book.title || book.authors.length === 0) return [];

  const query = [book.title, ...book.authors].join(" ");
  const page = await fetchDocument(searchPageUrl(store, book.language, query));

  if (!page) return [];

  return parseSearchResults(page)
    .filter((result) => isSameBook(book, result))
    .map((result) => result.slug);
};
