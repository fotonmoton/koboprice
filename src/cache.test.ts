import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CacheablePrice } from "./bookPriceFor";

const KEY = "KOBOPRICE";
const URL = "https://www.kobo.com/pl/en/ebook/some-book";
const price: CacheablePrice = {
  status: "loaded",
  url: URL,
  localPrice: "31,21 zł",
  usd: { intValue: 780, formatted: "$7.80" },
};
const rates = { date: "2026-11-28", usd: { pln: 4 } };

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

// The cache keeps its state per module instance, so every test gets a fresh one.
const freshCache = async (storage: unknown) => {
  vi.resetModules();
  vi.stubGlobal("localStorage", storage);
  return import("./cache");
};

describe("cache", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("formats today as a local yyyy-mm-dd day", async () => {
    const { today } = await freshCache(memoryStorage());
    expect(today()).toBe("2026-11-28");
  });

  it("is empty at first", async () => {
    const cache = await freshCache(memoryStorage());
    expect(cache.getBookPrice(URL)).toBeUndefined();
    expect(cache.getRates()).toBeUndefined();
  });

  it("survives a page reload", async () => {
    const storage = memoryStorage();
    const first = await freshCache(storage);
    first.cacheBookPrice(URL, price);
    first.cacheRates(rates);

    const second = await freshCache(storage);
    expect(second.getBookPrice(URL)).toEqual(price);
    expect(second.getRates()).toEqual(rates);
  });

  it("drops entries from other days", async () => {
    const stale = {
      version: 2,
      books: { [URL]: { cachedAt: "2026-11-27", price } },
      rates: { cachedAt: "2026-11-27", rates },
    };
    const cache = await freshCache(
      memoryStorage({ [KEY]: JSON.stringify(stale) }),
    );
    expect(cache.getBookPrice(URL)).toBeUndefined();
    expect(cache.getRates()).toBeUndefined();
  });

  it("ignores data stored in an older shape", async () => {
    const old = { books: { [URL]: { cachedAt: "2026-11-28" } }, countries: {} };
    const cache = await freshCache(
      memoryStorage({ [KEY]: JSON.stringify(old) }),
    );
    expect(cache.getBookPrice(URL)).toBeUndefined();
  });

  it("ignores corrupt stored data", async () => {
    const cache = await freshCache(memoryStorage({ [KEY]: "{not json" }));
    expect(cache.getBookPrice(URL)).toBeUndefined();
    cache.cacheBookPrice(URL, price);
    expect(cache.getBookPrice(URL)).toEqual(price);
  });

  it("keeps working in memory when storage is unavailable", async () => {
    const broken = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    const cache = await freshCache(broken);
    cache.cacheBookPrice(URL, price);
    expect(cache.getBookPrice(URL)).toEqual(price);
  });
});
