import type { Book, BookFormat } from "./book";

// A book in the search results. Besides who it is, a result shows what sets
// this edition apart and what it costs: kept as the page shows it, and only
// when the result has it.
export type SearchResult = {
  format: BookFormat;
  slug: string;
  title: string;
  authors: string[];
  // as shown, e.g. "37,89 zł" or "$22.99 USD"
  price?: string;
  // the year it was published, e.g. "2018"
  year?: string;
  // the language's code, e.g. "EN"
  language?: string;
  // the series it belongs to, e.g. "The Foundation Trilogy"
  series?: string;
  // audiobooks only
  narrators?: string[];
  abridgement?: string;
  length?: string;
};

const TITLE_LINK = 'a[data-testid="title"]';
const AUTHOR_LINK = 'a[href*="/author/"]';
const AUTHORS_BLOCK = '[data-testid="authors"]';
const RESULT_PATH = /\/(ebook|audiobook)\/([^/?#]+)/;

const PRICING = '[data-testid$="-pricing"]';
// (sic: Kobo's own spelling)
const YEAR = '[data-testid="book-card-pulication-year"] p';
const LANGUAGE = '[data-testid="book-card-language-iso"] p';
const SERIES = 'dd[data-testid="series-product-type-and-number"]';
const NARRATORS = '[data-testid="narrators"]';
const AUDIOBOOK_TYPE = '[data-testid="audiobook-type"] p';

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

const TOTAL = '[data-testid="total-results-search"]';

// How many pages of results a search has, from the line above the results:
// "Showing 1 - 12 of 42 Results" (in the store's language, e.g. "Es werden
// 1 – 12 von 23 Ergebnissen angezeigt"). Its numbers are where the page
// starts and ends and how many results there are in all, whatever the
// language. 1 when the line isn't there.
export const resultPages = (page: ParentNode) => {
  const numbers = (page.querySelector(TOTAL)?.textContent ?? "").match(
    /\d+(?:[.,\u00a0\u202f ]\d{3})*/g,
  );
  if (!numbers || numbers.length < 3) return 1;

  const [start, end, total] = numbers
    .slice(0, 3)
    .map((n) => Number(n.replace(/\D/g, "")));
  const perPage = end - start + 1;

  return perPage > 0 && total > 0 ? Math.ceil(total / perPage) : 1;
};

const textOf = (element: Element | null | undefined) =>
  clean(element?.textContent) || undefined;

// The price a result shows. Its label ("Price") is a span inside the span that
// holds the amount, so the amount is the text that is not in the label. A
// result with a discount has an "Old Price" span before it, whose amount is in
// a span of its own and so isn't text of the outer span: that one is skipped,
// and the price that is read is the one to pay.
const priceOf = (container: Element) => {
  for (const outer of container.querySelectorAll(`${PRICING} span`)) {
    if (![...outer.children].some((child) => child.tagName === "SPAN"))
      continue;

    const own = [...outer.childNodes]
      .filter((node) => node.nodeType === 3)
      .map((node) => node.textContent)
      .join("");

    const amount = clean(own);
    if (amount) return amount;
  }
};

const narratorsOf = (container: Element) => {
  const links =
    container
      .querySelector(NARRATORS)
      ?.parentElement?.querySelectorAll("dd a") ?? [];
  const names = [...links].map(textOf).filter((name) => name !== undefined);

  return names.length > 0 ? names : undefined;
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

    const container = productContainer(link);
    const [abridgement, length] = [
      ...container.querySelectorAll(AUDIOBOOK_TYPE),
    ].map(textOf);

    results.push({
      format: match[1] as BookFormat,
      slug: match[2],
      title: clean(link.textContent),
      authors: authorsOf(container),
      price: priceOf(container),
      year: textOf(container.querySelector(YEAR)),
      language: textOf(container.querySelector(LANGUAGE)),
      series: textOf(container.querySelector(SERIES)),
      narrators: narratorsOf(container),
      abridgement,
      length,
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

// Is this result the same work as `book` (the same title and authors), in
// whatever medium? Deliberately strict, like isSameBook.
export const isSameWork = (book: Book, result: SearchResult) => {
  const title = normalize(book.title);
  const authors = authorsKey(book.authors);

  return (
    title !== "" &&
    authors !== "" &&
    normalize(result.title) === title &&
    authorsKey(result.authors) === authors
  );
};

// Is this result another edition of `book`? Deliberately strict: the same
// format, the same title and the same authors. A result that doesn't match is
// skipped, so the worst case is a store reported as "not found", never the
// price of a different book.
export const isSameBook = (book: Book, result: SearchResult) =>
  result.format === book.format && isSameWork(book, result);
