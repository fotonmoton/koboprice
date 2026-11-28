import type { Book, BookFormat } from "./book";

export type SearchResult = {
  format: BookFormat;
  slug: string;
  title: string;
  authors: string[];
};

const TITLE_LINK = 'a[data-testid="title"]';
const AUTHOR_LINK = 'a[href*="/author/"]';
const AUTHORS_BLOCK = '[data-testid="authors"]';
const RESULT_PATH = /\/(ebook|audiobook)\/([^/?#]+)/;

const clean = (text: string | null | undefined) =>
  (text ?? "").replace(/\s+/g, " ").trim();

const pathOf = (link: Element) =>
  (link.getAttribute("href") ?? "").split("?")[0];

// A product shows up more than once in the results (a variant per screen
// size), so its container is the biggest block that only holds this product's
// title links.
const productContainer = (link: Element) => {
  let container = link;

  for (let parent = link.parentElement; parent; parent = parent.parentElement) {
    const products = new Set(
      [...parent.querySelectorAll(TITLE_LINK)].map(pathOf),
    );
    if (products.size > 1) break;
    container = parent;
  }

  return container;
};

// The people a result lists as authors. The block that lists them is read when
// there is one, because the rest of a result can link other people too (an
// audiobook's narrator, for one); otherwise every author link in the result.
const authorsOf = (container: Element) => {
  const links = (root: ParentNode) => [...root.querySelectorAll(AUTHOR_LINK)];
  const block = container.querySelector(AUTHORS_BLOCK);
  const listed = block ? links(block) : [];
  const names = (listed.length > 0 ? listed : links(container)).map((link) =>
    clean(link.textContent),
  );

  return [...new Set(names.filter(Boolean))];
};

// The books on a Kobo search results page, in the order shown. The
// "also available as audiobook" links inside a result are other products and
// aren't results themselves.
export const parseSearchResults = (page: ParentNode): SearchResult[] => {
  const results: SearchResult[] = [];
  const seen = new Set<string>();

  for (const link of page.querySelectorAll(TITLE_LINK)) {
    const match = pathOf(link).match(RESULT_PATH);
    if (!match || seen.has(match[0])) continue;
    seen.add(match[0]);

    results.push({
      format: match[1] as BookFormat,
      slug: match[2],
      title: clean(link.textContent),
      authors: authorsOf(productContainer(link)),
    });
  }

  return results;
};

// Same text apart from case, accents, punctuation and spacing.
const normalize = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’‘`´]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

// The same people, in any order.
const authorsKey = (authors: string[]) =>
  authors.map(normalize).filter(Boolean).sort().join("|");

// Identifies a book regardless of its edition: the same format, title and
// authors (see isSameBook). Null when the title or authors are unknown, which
// also means the book can't be searched for.
export const bookKey = (book: Book): string | null => {
  const title = normalize(book.title);
  const authors = authorsKey(book.authors);

  return title && authors ? `${book.format}:${title}|${authors}` : null;
};

// Is this result another edition of `book`? Deliberately strict: the same
// format, the same title and the same authors. A result that doesn't match is
// skipped, so the worst case is a store reported as "not found", never the
// price of a different book.
export const isSameBook = (book: Book, result: SearchResult) => {
  const title = normalize(book.title);
  const authors = authorsKey(book.authors);

  return (
    title !== "" &&
    authors !== "" &&
    result.format === book.format &&
    normalize(result.title) === title &&
    authorsKey(result.authors) === authors
  );
};
