import { useCallback, useMemo, useState } from "preact/hooks";
import type { Book } from "./book";
import { bookPageUrl } from "./book";
import type { StorePrice } from "./bookPriceFor";
import { bookPriceFor } from "./bookPriceFor";
import type { Country } from "./countries";
import { COUNTRIES } from "./countries";
import { loadPrices, lookUp } from "./loadPrices";
import { toFailure } from "./lookupError";
import { getRate } from "./rates";
import { resetSearchGuard } from "./searchGuard";

// "error": the load couldn't even start (no exchange rates), see `error`
export type LoadState = "idle" | "loading" | "done" | "error";

// A store, what we know about it so far (nothing until it has loaded), the
// page to open for it (the edition that was priced once known, else the page's
// own) and whether it is being looked up again after a failure.
export type StoreRow = Country & {
  price?: StorePrice;
  url: string;
  retrying: boolean;
};

const usdCents = ({ price }: StoreRow) =>
  price?.status === "loaded" ? price.usd.intValue : Infinity;

// Where a row goes: priced stores first, then the ones that failed (so their
// Retry is easy to find), then the ones with no price, then those not looked
// up yet.
const RANK = { loaded: 0, failed: 1, "not-found": 2 } as const;
const rank = ({ price }: StoreRow) => (price ? RANK[price.status] : 3);

// Cheapest first within the priced ones; the rest keep their original order.
export const sortRows = (rows: StoreRow[]): StoreRow[] =>
  rows
    .map((row, index) => ({ row, index }))
    .sort(
      (a, b) =>
        rank(a.row) - rank(b.row) ||
        // two unpriced stores have no cents to compare
        (usdCents(a.row) === usdCents(b.row)
          ? 0
          : usdCents(a.row) - usdCents(b.row)) ||
        a.index - b.index,
    )
    .map(({ row }) => row);

// A store whose price was found.
export type PricedRow = StoreRow & {
  price: Extract<StorePrice, { status: "loaded" }>;
};

// The cheapest store that has a price, in rows sorted by sortRows.
export const bestRow = (rows: StoreRow[]) =>
  rows.find((row): row is PricedRow => row.price?.status === "loaded");

export const storeRow = (
  country: Country,
  book: Book,
  price: StorePrice | undefined,
  retrying = false,
): StoreRow => ({
  ...country,
  price,
  retrying,
  url:
    price && price.status !== "failed"
      ? price.url
      : bookPageUrl(country.countryCode, book),
});

export const usePrices = (book: Book) => {
  const [prices, setPrices] = useState<Record<string, StorePrice>>({});
  const [retrying, setRetrying] = useState<string[]>([]);
  const [state, setState] = useState<LoadState>("idle");
  const [error, setError] = useState<string>();

  const load = useCallback(async () => {
    resetSearchGuard();
    setPrices({});
    setError(undefined);
    setState("loading");

    try {
      // every price needs the rates: fail now, once, instead of in every store
      await getRate("usd");
    } catch (e) {
      setError(toFailure(e).message);
      setState("error");
      return;
    }

    await loadPrices(
      COUNTRIES,
      (country) => bookPriceFor(country, book),
      (country, price) =>
        setPrices((current) => ({ ...current, [country.countryCode]: price })),
    );

    setState("done");
    l("DONE");
  }, [book]);

  // Looks one store up again, e.g. after it timed out or Kobo limited us.
  const retry = useCallback(
    async (countryCode: string) => {
      const country = COUNTRIES.find((c) => c.countryCode === countryCode);
      if (!country) return;

      resetSearchGuard();
      setRetrying((current) => [...current, countryCode]);

      const price = await lookUp(country, (c) => bookPriceFor(c, book));

      setPrices((current) => ({ ...current, [countryCode]: price }));
      setRetrying((current) => current.filter((code) => code !== countryCode));
    },
    [book],
  );

  const rows = useMemo(
    () =>
      sortRows(
        COUNTRIES.map((country) =>
          storeRow(
            country,
            book,
            prices[country.countryCode],
            retrying.includes(country.countryCode),
          ),
        ),
      ),
    [prices, retrying, book],
  );

  // 0..1, how many stores have reported back
  const progress = Object.keys(prices).length / COUNTRIES.length;

  // the cheapest store, once one has a price
  const best = useMemo(() => bestRow(rows), [rows]);

  return { rows, best, progress, state, error, load, retry };
};
