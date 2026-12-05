import { useCallback, useMemo, useRef, useState } from "preact/hooks";
import type { Book } from "./book";
import { bookPageUrl } from "./book";
import type { StorePrice } from "./bookPriceFor";
import type { Country } from "./countries";
import { COUNTRIES } from "./countries";
import { forEachLimited } from "./forEachLimited";
import { lookUp } from "./lookUp";
import { toFailure } from "./lookupError";
import { getRate } from "./rates";
import { resetSearchGuard } from "./searchGuard";

// Few stores at a time, on purpose: hammering Kobo with every store at once
// looks like a DoS and triggers captchas.
const CONCURRENCY = 2;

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

// What we know about a store during a load: its price once it has reported
// back, and whether it is being looked up right now.
type Lookup = { price?: StorePrice; looking: boolean };

// `countries`: the stores to search on the next load (Settings can skip some).
// The rows are the stores of the last load, so changing Settings doesn't
// change the list on screen.
export const usePrices = (book: Book, countries: Country[]) => {
  const [lookups, setLookups] = useState<Record<string, Lookup>>({});
  const [searched, setSearched] = useState(countries);
  const toSearch = useRef(countries);
  toSearch.current = countries;
  const [state, setState] = useState<LoadState>("idle");
  const [error, setError] = useState<string>();

  // Looks one store up and keeps what it finds; a failure is kept as the
  // store's price, so this never throws.
  const lookUpStore = useCallback(
    async (country: Country) => {
      const set = (lookup: Partial<Lookup>) =>
        setLookups((current) => ({
          ...current,
          [country.countryCode]: {
            ...current[country.countryCode],
            looking: false,
            ...lookup,
          },
        }));

      set({ looking: true });
      set({ price: await lookUp(country, book) });
    },
    [book],
  );

  const load = useCallback(async () => {
    const stores = toSearch.current;
    resetSearchGuard();
    setSearched(stores);
    setLookups({});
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

    await forEachLimited(stores, CONCURRENCY, lookUpStore);

    setState("done");
    l("DONE");
  }, [lookUpStore]);

  // Looks one store up again, e.g. after it timed out or Kobo limited us.
  const retry = useCallback(
    async (countryCode: string) => {
      const country = COUNTRIES.find((c) => c.countryCode === countryCode);
      if (!country) return;

      resetSearchGuard();
      await lookUpStore(country);
    },
    [lookUpStore],
  );

  const rows = useMemo(
    () =>
      sortRows(
        searched.map((country) => {
          const lookup = lookups[country.countryCode];
          return storeRow(country, book, lookup?.price, lookup?.looking);
        }),
      ),
    [lookups, searched, book],
  );

  // 0..1, how many stores have reported back
  const progress =
    Object.values(lookups).filter((lookup) => lookup.price).length /
    Math.max(searched.length, 1);

  // the cheapest store, once one has a price
  const best = useMemo(() => bestRow(rows), [rows]);

  return { rows, best, progress, state, error, load, retry };
};
