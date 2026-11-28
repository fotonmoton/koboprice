import { bookUrl } from "./bookUrl";
import { cacheBookPrice, getBookPrice } from "./cache";
import type { ConvertedPrice } from "./convertPrice";
import { convertPrice } from "./convertPrice";
import type { Country } from "./countries";
import { extractPrice } from "./extractPrice";
import { getRate } from "./rates";

// What we know about one store once we have looked at it.
export type CacheablePrice =
  // the book is sold there: `localPrice` as the store shows it, `usd` converted
  | { status: "loaded"; url: string; localPrice: string; usd: ConvertedPrice }
  // the page was reached but no price was found on it
  | { status: "not-found"; url: string };

export type StorePrice =
  | CacheablePrice
  // looking the store up blew up; never cached, so it can be retried
  | { status: "failed"; message: string };

export const bookPriceFor = async (country: Country): Promise<StorePrice> => {
  l("looking price for", country.countryCode);

  const url = bookUrl(country.countryCode);

  const fromCache = getBookPrice(url);

  if (fromCache) {
    l("found book price in cache", fromCache);
    return fromCache;
  }

  const localPrice = await extractPrice(url);

  let price: CacheablePrice = { status: "not-found", url };

  if (localPrice) {
    l("found price", localPrice, url);
    const rate = await getRate(country.currencyCode);
    price = {
      status: "loaded",
      url,
      localPrice,
      usd: convertPrice(localPrice, country.currencyCode, rate),
    };
  }

  cacheBookPrice(url, price);

  return price;
};
