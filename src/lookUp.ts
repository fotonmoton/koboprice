import type { Book } from "./book";
import type { StorePrice } from "./bookPriceFor";
import { bookPriceFor } from "./bookPriceFor";
import type { Country } from "./countries";
import { LookupError, toFailure } from "./lookupError";

// Looks the book up in one store. A lookup that throws is reported as a failed
// price, so it never stops the others.
export const lookUp = async (
  country: Country,
  book: Book,
): Promise<StorePrice> => {
  try {
    return await bookPriceFor(country, book);
  } catch (error) {
    l(
      "failed to load price for",
      country.countryCode,
      error instanceof LookupError ? error.detail : error,
    );
    return { status: "failed", ...toFailure(error) };
  }
};
