import type { CacheablePrice } from "./bookPriceFor";
import type { Rates } from "./rates";

// Prices and rates are only valid for the day they were fetched, so the
// cache holds nothing else: entries from other days are dropped on load.
// Bump CACHE_VERSION whenever the stored shape changes; older data is ignored.
const CACHE_KEY = "KOBOPRICE";
const CACHE_VERSION = 2;

type CacheState = {
  version: number;
  books: Record<string, { cachedAt: string; price: CacheablePrice }>;
  rates: { cachedAt: string; rates: Rates } | null;
};

// Local calendar day as yyyy-mm-dd.
export const today = () => {
  const now = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
};

const empty = (): CacheState => ({
  version: CACHE_VERSION,
  books: {},
  rates: null,
});

const read = (): CacheState => {
  try {
    const stored = JSON.parse(localStorage.getItem(CACHE_KEY) ?? "null");
    if (stored?.version === CACHE_VERSION) {
      const day = today();
      const books = Object.entries<CacheState["books"][string]>(stored.books);
      return {
        version: CACHE_VERSION,
        books: Object.fromEntries(books.filter(([, b]) => b.cachedAt === day)),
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

// `key` identifies a book in a store, e.g. "pl:ebook:some-book"
export const getBookPrice = (key: string): CacheablePrice | undefined =>
  current().books[key]?.price;

export const cacheBookPrice = (key: string, price: CacheablePrice) => {
  current().books[key] = { cachedAt: today(), price };
  persist();
};

export const getRates = (): Rates | undefined => current().rates?.rates;

export const cacheRates = (rates: Rates) => {
  current().rates = { cachedAt: today(), rates };
  persist();
};
