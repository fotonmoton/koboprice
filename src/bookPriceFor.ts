import type { Book } from "./book";
import { bookPageUrl } from "./book";
import { cacheBookPrice, getBookPrice } from "./cache";
import type { ConvertedPrice } from "./convertPrice";
import { convertPrice } from "./convertPrice";
import type { Country } from "./countries";
import { findEditions } from "./editions";
import { extractPrice } from "./extractPrice";
import { getRate } from "./rates";

// What we know about one store once we have looked at it.
export type CacheablePrice =
  // the book is sold there: `localPrice` as the store shows it, `usd` converted
  // and `url` the page of the cheapest edition the store sells
  | { status: "loaded"; url: string; localPrice: string; usd: ConvertedPrice }
  // no edition of the book has a price there; `url` is the page's own edition
  | { status: "not-found"; url: string };

export type StorePrice =
  | CacheablePrice
  // looking the store up blew up; never cached, so it can be retried
  | { status: "failed"; message: string };

// A book has a handful of editions at most; this bounds the requests per store.
const MAX_EDITIONS = 4;

// The same book can be sold as several editions, each with its own page and
// each in its own set of stores (sometimes at different prices in the same
// store). So a store is searched for the book's editions, every edition's page
// is read, and the cheapest wins.
export const bookPriceFor = async (
  country: Country,
  book: Book,
): Promise<StorePrice> => {
  l("looking price for", country.countryCode);

  const key = `${country.countryCode}:${book.format}:${book.slug}`;

  const fromCache = getBookPrice(key);

  if (fromCache) {
    l("found book price in cache", fromCache);
    return fromCache;
  }

  const found = await findEditions(country.countryCode, book);

  // The page's own edition goes first and is always checked: the search is
  // strict, so it may miss it.
  const slugs = [book.slug, ...found.filter((slug) => slug !== book.slug)];

  let cheapest: CacheablePrice | undefined;

  for (const slug of slugs.slice(0, MAX_EDITIONS)) {
    const url = bookPageUrl(country.countryCode, { ...book, slug });
    const localPrice = await extractPrice(url);

    if (!localPrice) continue;

    l("found price", localPrice, url);

    const rate = await getRate(country.currencyCode);
    const usd = convertPrice(localPrice, country.currencyCode, rate);

    if (
      !cheapest ||
      (cheapest.status === "loaded" && usd.intValue < cheapest.usd.intValue)
    ) {
      cheapest = { status: "loaded", url, localPrice, usd };
    }
  }

  const price: CacheablePrice = cheapest ?? {
    status: "not-found",
    url: bookPageUrl(country.countryCode, book),
  };

  cacheBookPrice(key, price);

  return price;
};
