import { useCallback, useMemo, useState } from "preact/hooks";
import type { StorePrice } from "./bookPriceFor";
import { bookPriceFor } from "./bookPriceFor";
import type { Country } from "./countries";
import { COUNTRIES } from "./countries";
import { loadPrices } from "./loadPrices";

export type LoadState = "idle" | "loading" | "done";

// A store and what we know about it so far (nothing until it has loaded).
export type StoreRow = Country & { price?: StorePrice };

const usdCents = ({ price }: StoreRow) =>
  price?.status === "loaded" ? price.usd.intValue : Infinity;

// Cheapest first; stores without a price keep their original order after them.
export const sortRows = (rows: StoreRow[]): StoreRow[] =>
  rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const byPrice = usdCents(a.row) - usdCents(b.row);
      // Infinity - Infinity is NaN, so unpriced stores fall through to `index`
      return byPrice || a.index - b.index;
    })
    .map(({ row }) => row);

export const usePrices = () => {
  const [prices, setPrices] = useState<Record<string, StorePrice>>({});
  const [state, setState] = useState<LoadState>("idle");

  const load = useCallback(async () => {
    setPrices({});
    setState("loading");

    await loadPrices(COUNTRIES, bookPriceFor, (country, price) =>
      setPrices((current) => ({ ...current, [country.countryCode]: price })),
    );

    setState("done");
    l("DONE");
  }, []);

  const rows = useMemo(
    () =>
      sortRows(
        COUNTRIES.map((country) => ({
          ...country,
          price: prices[country.countryCode],
        })),
      ),
    [prices],
  );

  // 0..1, how many stores have reported back
  const progress = Object.keys(prices).length / COUNTRIES.length;

  return { rows, progress, state, load };
};
