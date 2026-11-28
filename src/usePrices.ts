import { useCallback, useState } from "preact/hooks";
import type { BookPrice } from "./bookPriceFor";
import { bookPriceFor } from "./bookPriceFor";
import type { SelectedCountries } from "./cache";
import { COUNTRIES } from "./countries";

export type LoadState = "init" | "loading" | "done";

const sortPrices = (
  prices: BookPrice[],
  selectedCountries: SelectedCountries,
) =>
  prices.sort((a, b) => {
    if (!selectedCountries[a.countryCode]) return 1;
    if (!selectedCountries[b.countryCode]) return -1;

    return (
      (a?.convertedPrice?.intValue || Infinity) -
      (b?.convertedPrice?.intValue || Infinity)
    );
  });

export const usePrices = (selectedCountries: SelectedCountries) => {
  const [prices, setPrices] = useState<BookPrice[]>(COUNTRIES);
  const [state, setState] = useState<LoadState>("init");

  const load = useCallback(async () => {
    setState("loading");
    for (let index = 0; index < prices.length; index += 2) {
      if (!selectedCountries[prices[index].countryCode]) continue;

      // intentionally blocking execution
      // to resolve sequentially.
      // It should prevent DOS and triggering captcha
      if (index + 1 < prices.length) {
        const [first, second] = await Promise.all([
          bookPriceFor(prices[index]),
          bookPriceFor(prices[index + 1]),
        ]);
        prices[index] = first;
        prices[index + 1] = second;
      } else {
        prices[index] = await bookPriceFor(prices[index]);
      }

      setPrices([...prices]);
    }
    setState("done");
    l("DONE");
  }, [selectedCountries]);

  const selectedCount = Object.values(selectedCountries).filter(Boolean).length;

  const alreadyLoaded = prices.filter(
    (p) => p.countryPrice != null && selectedCountries[p.countryCode],
  ).length;

  const percentChecked = (alreadyLoaded / selectedCount) * 100;

  return {
    prices: sortPrices(prices, selectedCountries),
    percentChecked: percentChecked.toFixed(2),
    load,
    state,
  };
};
