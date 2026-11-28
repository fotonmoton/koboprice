import type { StorePrice } from "./bookPriceFor";
import type { Country } from "./countries";
import { LookupError, toFailure } from "./lookupError";

// Few requests at a time, on purpose: hammering Kobo with every store at once
// looks like a DoS and triggers captchas.
const CONCURRENCY = 2;

// Looks up every country with at most `concurrency` lookups in flight and
// reports each result as soon as it is known. A lookup that throws is reported
// as a failed price instead of stopping the others.
export const loadPrices = async (
  countries: Country[],
  fetchPrice: (country: Country) => Promise<StorePrice>,
  onPrice: (country: Country, price: StorePrice) => void,
  concurrency = CONCURRENCY,
) => {
  let next = 0;

  const worker = async () => {
    while (next < countries.length) {
      const country = countries[next++];
      let price: StorePrice;

      try {
        price = await fetchPrice(country);
      } catch (error) {
        l(
          "failed to load price for",
          country.countryCode,
          error instanceof LookupError ? error.detail : error,
        );
        price = { status: "failed", ...toFailure(error) };
      }

      onPrice(country, price);
    }
  };

  await Promise.all(Array.from({ length: concurrency }, worker));
};
