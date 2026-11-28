import type { Rates } from "./rates";

// Everything cached is only valid for the day it was fetched, so entries from
// other days are dropped on load. Bump CACHE_VERSION whenever the stored shape
// changes; older data is ignored.
//
// What is kept, in the smallest pieces that don't change during the day:
//  - the price of one edition in one store (or that it isn't sold there)
//  - which editions of a book one store's search listed
//  - the exchange rates
// Which store is cheapest, and where to link, is worked out from these.
const CACHE_KEY = "KOBOPRICE";
const CACHE_VERSION = 3;

type Dated<T> = T & { cachedAt: string };

type CacheState = {
  version: number;
  // key: "<store>:<format>:<slug>"; null: the edition has no price there
  prices: Record<string, Dated<{ price: string | null }>>;
  // key: "<book key>@<store>"
  searches: Record<string, Dated<{ slugs: string[] }>>;
  rates: Dated<{ rates: Rates }> | null;
};

// Local calendar day as yyyy-mm-dd.
export const today = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const empty = (): CacheState => ({
  version: CACHE_VERSION,
  prices: {},
  searches: {},
  rates: null,
});

const fromToday = <T extends { cachedAt: string }>(
  entries: Record<string, T> | undefined,
  day: string,
) =>
  Object.fromEntries(
    Object.entries(entries ?? {}).filter(([, entry]) => entry.cachedAt === day),
  );

const read = (): CacheState => {
  try {
    const stored = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (stored?.version === CACHE_VERSION) {
      const day = today();
      return {
        version: CACHE_VERSION,
        prices: fromToday(stored.prices, day),
        searches: fromToday(stored.searches, day),
        rates: stored.rates?.cachedAt === day ? stored.rates : null,
      };
    }
  } catch {
    // storage is blocked or holds garbage: start with an empty cache
  }
  return empty();
};

// Loaded once per page, then kept in memory and written through.
let state: CacheState | undefined;

const current = () => {
  if (!state) state = read();
  return state;
};

const persist = () => {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(current()));
  } catch {
    // storage is full or blocked: the in-memory cache still works
  }
};

const priceKey = (store: string, format: string, slug: string) =>
  `${store}:${format}:${slug}`;

// The price text of an edition in a store, null when it has none there, and
// undefined when we don't know yet.
export const getEditionPrice = (
  store: string,
  format: string,
  slug: string,
): string | null | undefined =>
  current().prices[priceKey(store, format, slug)]?.price;

export const cacheEditionPrice = (
  store: string,
  format: string,
  slug: string,
  price: string | null,
) => {
  current().prices[priceKey(store, format, slug)] = {
    cachedAt: today(),
    price,
  };
  persist();
};

// `bookKey` identifies a book regardless of the edition (see bookKey()).
const searchKey = (bookKey: string, store: string) => `${bookKey}@${store}`;

export const getSearch = (bookKey: string, store: string) =>
  current().searches[searchKey(bookKey, store)]?.slugs;

export const cacheSearch = (
  bookKey: string,
  store: string,
  slugs: string[],
) => {
  current().searches[searchKey(bookKey, store)] = { cachedAt: today(), slugs };
  persist();
};

// The editions of a book that any store's search has listed today.
export const getKnownEditions = (bookKey: string): string[] => {
  const prefix = `${bookKey}@`;
  const slugs = Object.entries(current().searches)
    .filter(([key]) => key.startsWith(prefix))
    .flatMap(([, entry]) => entry.slugs);

  return [...new Set(slugs)];
};

export const getRates = (): Rates | undefined => current().rates?.rates;

export const cacheRates = (rates: Rates) => {
  current().rates = { cachedAt: today(), rates };
  persist();
};
