import type { Book } from "./book";
import { bookPageUrl } from "./book";
import { cacheEditionPrice, getEditionPrice } from "./cache";
import type { ConvertedPrice } from "./convertPrice";
import { convertPrice } from "./convertPrice";
import type { Country } from "./countries";
import type { StoreSearch } from "./editions";
import { knownOffers, searchStore } from "./editions";
import { extractPrice } from "./extractPrice";
import type { Failure } from "./lookupError";
import { LookupError } from "./lookupError";
import type { EditionOffer } from "./offers";
import { getRate } from "./rates";

// An offer of a store, in USD, and the page to buy it on.
export type PricedOffer = EditionOffer & {
  url: string;
  usd: ConvertedPrice;
};

// What we know about one store once we have looked at it.
export type StorePrice =
  // The book is sold there. `offers` is everything the store sells of it: the
  // editions in the book's own medium first, then the other medium, cheapest
  // first in each. `url`, `localPrice` (as the store shows it) and `usd` are
  // those of the cheapest offer in the book's own medium. `missingPages` are
  // pages of the store's search that couldn't be read, so the offers may lack
  // what was on them.
  | {
      status: "loaded";
      url: string;
      localPrice: string;
      usd: ConvertedPrice;
      offers: PricedOffer[];
      missingPages: number[];
    }
  // the store sells no edition of the book in its own medium; `url` is the
  // page's own edition
  | { status: "not-found"; url: string }
  // looking the store up failed, see Failure; not remembered, so it can be retried
  | ({ status: "failed" } & Failure);

// What the edition of the page being looked at is called when the store's
// search didn't say.
const OWN_EDITION = "This edition";

// Without a search, a book has a handful of editions at most; this bounds the
// pages read per store.
const MAX_EDITIONS = 4;

// The price of one edition in a store, as the store shows it; null when the
// edition isn't sold there. Remembered for the day either way.
const editionPrice = async (store: string, book: Book, slug: string) => {
  const cached = getEditionPrice(store, book.format, slug);
  if (cached !== undefined) return cached;

  const price = await extractPrice(bookPageUrl(store, { ...book, slug }));
  cacheEditionPrice(store, book.format, slug, price);

  return price;
};

// When a store's search can't be used: the page's own edition, then the
// editions that searches in other stores found, reading their pages. The first
// one with a price is the store's only offer. Rejects with `searchError` when
// none has a price, because then the search was needed.
const offerWithoutSearch = async (
  store: string,
  book: Book,
  searchError: unknown,
): Promise<EditionOffer> => {
  const editions: { slug: string; label: string }[] = [
    { slug: book.slug, label: OWN_EDITION },
    ...knownOffers(book),
  ];

  for (const { slug, label } of editions.slice(0, MAX_EDITIONS)) {
    const price = await editionPrice(store, book, slug);
    if (price) return { slug, format: book.format, label, price };
  }

  throw searchError;
};

// The page's own edition can be on a page of the results that wasn't read, or
// not among them at all. When the results don't list it, its page says whether
// the store sells it. (A result without a price is listed too: that edition
// isn't sold there.)
const ownOffer = async (
  store: string,
  book: Book,
  search: StoreSearch,
): Promise<EditionOffer[]> => {
  if (search.listed.includes(book.slug)) return [];

  const price = await editionPrice(store, book, book.slug);

  return price
    ? [{ slug: book.slug, format: book.format, label: OWN_EDITION, price }]
    : [];
};

const byPrice = (a: PricedOffer, b: PricedOffer) =>
  a.usd.intValue - b.usd.intValue;

// Converts the offers to USD and works out the store's price: the cheapest
// offer in the book's own medium. An offer whose price can't be read is left
// out, unless none can be, which is a failure of the store.
const priceOffers = async (
  country: Country,
  book: Book,
  offers: EditionOffer[],
  missingPages: number[],
): Promise<StorePrice> => {
  const store = country.countryCode;
  const notFound = {
    status: "not-found",
    url: bookPageUrl(store, book),
  } as const;
  if (offers.length === 0) return notFound;

  const rate = await getRate(country.currencyCode);
  const priced: PricedOffer[] = [];
  let unreadable: LookupError | undefined;

  for (const offer of offers) {
    try {
      priced.push({
        ...offer,
        url: bookPageUrl(store, {
          ...book,
          format: offer.format,
          slug: offer.slug,
        }),
        usd: convertPrice(offer.price, rate),
      });
    } catch (error) {
      if (!(error instanceof LookupError && error.kind === "parse"))
        throw error;
      l("leaving out an offer with a price that can't be read", offer.slug);
      unreadable = error;
    }
  }

  if (priced.length === 0 && unreadable) throw unreadable;

  const own = priced
    .filter((offer) => offer.format === book.format)
    .sort(byPrice);
  const other = priced
    .filter((offer) => offer.format !== book.format)
    .sort(byPrice);
  const [cheapest] = own;

  if (!cheapest) return notFound;

  return {
    status: "loaded",
    url: cheapest.url,
    localPrice: cheapest.price,
    usd: cheapest.usd,
    offers: [...own, ...other],
    missingPages,
  };
};

// Looks the book up in a store: searches it (every page of the results), and
// what the store sells of the book is its offers, in either medium. The page's
// own edition is added when the results don't list it. When the search can't
// be read at all, the pages of the page's own edition and of known editions
// are read instead (see offerWithoutSearch).
export const bookPriceFor = async (
  country: Country,
  book: Book,
): Promise<StorePrice> => {
  l("looking price for", country.countryCode);

  const store = country.countryCode;

  let search: StoreSearch;
  try {
    search = await searchStore(store, book);
  } catch (error) {
    const offer = await offerWithoutSearch(store, book, error);
    return priceOffers(country, book, [offer], []);
  }

  return priceOffers(
    country,
    book,
    [...search.offers, ...(await ownOffer(store, book, search))],
    search.missingPages,
  );
};
