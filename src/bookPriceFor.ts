import { format, isToday } from "date-fns";
import { bookUrl } from "./bookUrl";
import { cacheBookPrice, getBookPrice } from "./cache";
import type { ConvertedPrice } from "./convertPrice";
import { convertPrice } from "./convertPrice";
import type { Country } from "./countries";
import { extractPrice } from "./extractPrice";
import { getRate } from "./rates";

export type BookPrice = Country & {
  countryPrice?: string;
  convertedPrice?: ConvertedPrice;
  url?: string;
  cachedAt?: string;
};

export const bookPriceFor = async (country: Country): Promise<BookPrice> => {
  l("looking price for", country.countryCode);

  const url = bookUrl(country.countryCode);

  const fromCache = getBookPrice(url);

  if (fromCache?.cachedAt && isToday(fromCache.cachedAt)) {
    l("found book price in cache", fromCache);
    return fromCache;
  }

  const countryPrice = await extractPrice(url);

  let convertedPrice: ConvertedPrice | undefined;

  if (countryPrice) {
    l("found price", countryPrice, url);
    const rate = await getRate(country.currencyCode);
    convertedPrice = await convertPrice(
      countryPrice,
      country.currencyCode,
      rate,
    );
  }

  const newPrice: BookPrice = {
    ...country,
    countryPrice,
    convertedPrice,
    url,
    cachedAt: format(new Date(), "yyyy-MM-dd"),
  };

  cacheBookPrice(newPrice, url);

  return newPrice;
};
