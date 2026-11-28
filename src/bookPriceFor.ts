import type { Book } from "./book";
import { bookPageUrl } from "./book";
import { cacheEditionPrice, getEditionPrice } from "./cache";
import type { ConvertedPrice } from "./convertPrice";
import { convertPrice } from "./convertPrice";
import type { Country } from "./countries";
import { knownEditions, searchStore } from "./editions";
import { extractPrice } from "./extractPrice";
import type { Failure } from "./lookupError";
import { getRate } from "./rates";

// What we know about one store once we have looked at it.
export type StorePrice =
  // the book is sold there: `localPrice` as the store shows it, `usd` converted
  // and `url` the page of the edition that was priced
  | { status: "loaded"; url: string; localPrice: string; usd: ConvertedPrice }
  // no edition we know of has a price there; `url` is the page's own edition
  | { status: "not-found"; url: string }
  // looking the store up failed, see Failure; not remembered, so it can be retried
  | ({ status: "failed" } & Failure);

// A book has a handful of editions at most; this bounds the pages read per store.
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

// Looks the book up in a store, trying the cheap things first:
//  1. the page's own edition: the same address in this store
//  2. editions that searches in other stores have already found
//  3. only then, a search of this store for the book's editions
// The first edition with a price wins. The same book can be sold as several
// editions, each only in some stores, which is why 2 and 3 exist.
export const bookPriceFor = async (
  country: Country,
  book: Book,
): Promise<StorePrice> => {
  l("looking price for", country.countryCode);

  const store = country.countryCode;
  const tried = new Set<string>();

  const firstPriced = async (slugs: string[]) => {
    for (const slug of slugs) {
      if (tried.has(slug) || tried.size >= MAX_EDITIONS) continue;
      tried.add(slug);

      const localPrice = await editionPrice(store, book, slug);
      if (localPrice) return { slug, localPrice };
    }
  };

  // (a search is pointless once the page limit is used up)
  const found =
    (await firstPriced([book.slug, ...knownEditions(book)])) ??
    (tried.size < MAX_EDITIONS
      ? await firstPriced(
          (await searchStore(store, book)).offers
            .filter((offer) => offer.format === book.format)
            .map((offer) => offer.slug),
        )
      : undefined);

  if (!found) {
    return { status: "not-found", url: bookPageUrl(store, book) };
  }

  l("found price", found.localPrice, found.slug);

  const rate = await getRate(country.currencyCode);

  return {
    status: "loaded",
    url: bookPageUrl(store, { ...book, slug: found.slug }),
    localPrice: found.localPrice,
    usd: convertPrice(found.localPrice, rate),
  };
};
