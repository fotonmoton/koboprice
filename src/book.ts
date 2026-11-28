const ORIGIN = "https://www.kobo.com";

export type BookFormat = "ebook" | "audiobook";

// The book on the page the user is looking at.
export type Book = {
  format: BookFormat;
  // Identifies the page's own edition. The same book can be sold as several
  // editions (different publishers, ISBNs and slugs), each in its own set of
  // stores, so this slug doesn't exist in every store.
  slug: string;
  // the page's UI language segment, e.g. "en"; any language works in any store
  language: string;
  title: string;
  authors: string[];
};

const AUTHOR_LINK = 'a[href*="/author/"]';

// "/pl/en/ebook/some-book" -> language "en", format "ebook", slug "some-book"
const BOOK_PATH = /^\/[a-z]{2}\/([a-z]{2})\/(ebook|audiobook)\/([^/?#]+)/;

const clean = (text: string | null | undefined) =>
  (text ?? "").replace(/\s+/g, " ").trim();

const readTitle = (page: ParentNode) =>
  clean(page.querySelector("h1")?.textContent);

// The authors are the author links in the block around the title; the rest
// of the page (recommendations, ...) has links to other people's books.
// Narrators and translators are linked differently, so they are not included.
const readAuthors = (page: ParentNode) => {
  let scope: Element | null = page.querySelector("h1");

  while (scope && !scope.querySelector(AUTHOR_LINK)) {
    scope = scope.parentElement;
    if (scope?.tagName === "BODY" || scope?.tagName === "HTML") return [];
  }

  const names = [...(scope?.querySelectorAll(AUTHOR_LINK) ?? [])].map((link) =>
    clean(link.textContent),
  );

  return [...new Set(names.filter(Boolean))];
};

// Reads the book from a Kobo product page. Null when `pathname` isn't one.
export const readBook = (page: ParentNode, pathname: string): Book | null => {
  const match = pathname.match(BOOK_PATH);
  if (!match) return null;

  const [, language, format, slug] = match;

  return {
    format: format as BookFormat,
    slug,
    language,
    title: readTitle(page),
    authors: readAuthors(page),
  };
};

export const bookPageUrl = (store: string, book: Book) =>
  `${ORIGIN}/${store}/${book.language}/${book.format}/${book.slug}`;

// A page of a store's search results (the first when `page` is left out).
export const searchPageUrl = (
  store: string,
  language: string,
  query: string,
  page = 1,
) =>
  `${ORIGIN}/${store}/${language}/search?query=${encodeURIComponent(query)}${
    page > 1 ? `&pagenumber=${page}` : ""
  }`;
