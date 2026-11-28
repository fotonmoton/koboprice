import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const KEY = "KOBOPRICE";
const BOOK = "ebook:good omens|neil gaiman|terry pratchett";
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

// A store's search that listed these editions, all priced.
const search = (...slugs: string[]) => ({
  missingPages: [] as number[],
  listed: slugs,
  offers: slugs.map((slug) => ({
    slug,
    format: "ebook" as const,
    label: `label of ${slug}`,
    price: "1,00 zł",
  })),
});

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
    expect(cache.getEditionPrice("pl", "ebook", "good-omens")).toBeUndefined();
    expect(cache.getSearch(BOOK, "pl")).toBeUndefined();
    expect(cache.getKnownOffers(BOOK).map((offer) => offer.slug)).toEqual([]);
    expect(cache.getRates()).toBeUndefined();
  });

  describe("edition prices", () => {
    it("remembers the price of an edition in a store", async () => {
      const cache = await freshCache(memoryStorage());
      cache.cacheEditionPrice("pl", "ebook", "good-omens", "37,89 zł");

      expect(cache.getEditionPrice("pl", "ebook", "good-omens")).toBe(
        "37,89 zł",
      );
    });

    it("tells 'not sold there' (null) from 'don't know yet' (undefined)", async () => {
      const cache = await freshCache(memoryStorage());
      cache.cacheEditionPrice("au", "ebook", "good-omens", null);

      expect(cache.getEditionPrice("au", "ebook", "good-omens")).toBeNull();
      expect(
        cache.getEditionPrice("au", "ebook", "good-omens-1"),
      ).toBeUndefined();
    });

    it("keeps editions, stores and formats apart", async () => {
      const cache = await freshCache(memoryStorage());
      cache.cacheEditionPrice("pl", "ebook", "good-omens", "37,89 zł");
      cache.cacheEditionPrice("pl", "ebook", "good-omens-1", "32,01 zł");

      expect(cache.getEditionPrice("pl", "ebook", "good-omens-1")).toBe(
        "32,01 zł",
      );
      expect(
        cache.getEditionPrice("de", "ebook", "good-omens"),
      ).toBeUndefined();
      expect(
        cache.getEditionPrice("pl", "audiobook", "good-omens"),
      ).toBeUndefined();
    });
  });

  describe("searches", () => {
    it("remembers what a store's search listed, even nothing", async () => {
      const cache = await freshCache(memoryStorage());
      cache.cacheSearch(BOOK, "pl", search("good-omens-1", "good-omens"));
      cache.cacheSearch(BOOK, "au", search());

      expect(cache.getSearch(BOOK, "pl")).toEqual(
        search("good-omens-1", "good-omens"),
      );
      expect(cache.getSearch(BOOK, "au")).toEqual({
        listed: [],
        offers: [],
        missingPages: [],
      });
      expect(cache.getSearch(BOOK, "de")).toBeUndefined();
    });

    it("knows the editions any store's search has listed", async () => {
      const cache = await freshCache(memoryStorage());
      cache.cacheSearch(BOOK, "pl", search("good-omens-1", "good-omens"));
      cache.cacheSearch(BOOK, "au", search("good-omens-1"));
      cache.cacheSearch(BOOK, "de", search("good-omens-2"));
      cache.cacheSearch("ebook:dune|frank herbert", "pl", search("dune"));

      expect(cache.getKnownOffers(BOOK).map((offer) => offer.slug)).toEqual([
        "good-omens-1",
        "good-omens",
        "good-omens-2",
      ]);
      expect(
        cache.getKnownOffers("ebook:other|someone").map((offer) => offer.slug),
      ).toEqual([]);
    });
    it("remembers which pages of the results couldn't be read", async () => {
      const cache = await freshCache(memoryStorage());
      cache.cacheSearch(BOOK, "pl", {
        ...search("good-omens"),
        missingPages: [2, 4],
      });

      expect(cache.getSearch(BOOK, "pl")?.missingPages).toEqual([2, 4]);
    });

    it("keeps the listed editions apart from the ones that are sold", async () => {
      const cache = await freshCache(memoryStorage());
      cache.cacheSearch(BOOK, "de", {
        missingPages: [],
        listed: ["good-omens-1", "good-omens"],
        offers: search("good-omens").offers,
      });

      expect(cache.getSearch(BOOK, "de")?.listed).toEqual([
        "good-omens-1",
        "good-omens",
      ]);
      expect(cache.getSearch(BOOK, "de")?.offers.map((o) => o.slug)).toEqual([
        "good-omens",
      ]);
    });

    it("knows each edition's offer once, with the label and medium it was listed with", async () => {
      const cache = await freshCache(memoryStorage());
      cache.cacheSearch(BOOK, "pl", search("good-omens-1"));
      cache.cacheSearch(BOOK, "au", search("good-omens-1", "good-omens-2"));

      expect(cache.getKnownOffers(BOOK)).toEqual([
        {
          slug: "good-omens-1",
          format: "ebook",
          label: "label of good-omens-1",
          price: "1,00 zł",
        },
        {
          slug: "good-omens-2",
          format: "ebook",
          label: "label of good-omens-2",
          price: "1,00 zł",
        },
      ]);
    });
  });

  it("survives a page reload", async () => {
    const storage = memoryStorage();
    const first = await freshCache(storage);
    first.cacheEditionPrice("pl", "ebook", "good-omens", "37,89 zł");
    first.cacheEditionPrice("au", "ebook", "good-omens", null);
    first.cacheSearch(BOOK, "pl", search("good-omens-1"));
    first.cacheRates(rates);

    const second = await freshCache(storage);
    expect(second.getEditionPrice("pl", "ebook", "good-omens")).toBe(
      "37,89 zł",
    );
    expect(second.getEditionPrice("au", "ebook", "good-omens")).toBeNull();
    expect(second.getSearch(BOOK, "pl")).toEqual(search("good-omens-1"));
    expect(second.getKnownOffers(BOOK).map((offer) => offer.slug)).toEqual([
      "good-omens-1",
    ]);
    expect(second.getRates()).toEqual(rates);
  });

  it("drops entries from other days", async () => {
    const stale = {
      version: 5,
      prices: {
        "pl:ebook:good-omens": { cachedAt: "2026-11-27", price: "37,89 zł" },
      },
      searches: { [`${BOOK}@pl`]: { cachedAt: "2026-11-27", slugs: ["x"] } },
      rates: { cachedAt: "2026-11-27", rates },
    };
    const cache = await freshCache(
      memoryStorage({ [KEY]: JSON.stringify(stale) }),
    );

    expect(cache.getEditionPrice("pl", "ebook", "good-omens")).toBeUndefined();
    expect(cache.getSearch(BOOK, "pl")).toBeUndefined();
    expect(cache.getKnownOffers(BOOK).map((offer) => offer.slug)).toEqual([]);
    expect(cache.getRates()).toBeUndefined();
  });

  it("keeps today's entries and drops only the old ones", async () => {
    const mixed = {
      version: 5,
      prices: {
        "pl:ebook:a": { cachedAt: "2026-11-28", price: "1,00 zł" },
        "pl:ebook:b": { cachedAt: "2026-11-27", price: "2,00 zł" },
      },
      searches: {},
      rates: null,
    };
    const cache = await freshCache(
      memoryStorage({ [KEY]: JSON.stringify(mixed) }),
    );

    expect(cache.getEditionPrice("pl", "ebook", "a")).toBe("1,00 zł");
    expect(cache.getEditionPrice("pl", "ebook", "b")).toBeUndefined();
  });

  it("ignores data stored in an older shape", async () => {
    // version 2: whole books; 3: searches listed only slugs; 4: searches
    // didn't say which pages were missing
    const old = {
      version: 4,
      prices: { "pl:ebook:good-omens": { cachedAt: "2026-11-28", price: "1" } },
      searches: { "x@pl": { cachedAt: "2026-11-28", slugs: ["good-omens"] } },
      rates: null,
    };
    const cache = await freshCache(
      memoryStorage({ [KEY]: JSON.stringify(old) }),
    );

    expect(cache.getEditionPrice("pl", "ebook", "good-omens")).toBeUndefined();
    cache.cacheEditionPrice("pl", "ebook", "good-omens", "1,00 zł");
    expect(cache.getEditionPrice("pl", "ebook", "good-omens")).toBe("1,00 zł");
  });

  it("ignores corrupt stored data", async () => {
    const cache = await freshCache(memoryStorage({ [KEY]: "{not json" }));

    expect(cache.getEditionPrice("pl", "ebook", "x")).toBeUndefined();
    cache.cacheEditionPrice("pl", "ebook", "x", "1,00 zł");
    expect(cache.getEditionPrice("pl", "ebook", "x")).toBe("1,00 zł");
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

    cache.cacheEditionPrice("pl", "ebook", "x", "1,00 zł");
    cache.cacheSearch(BOOK, "pl", search("x"));
    expect(cache.getEditionPrice("pl", "ebook", "x")).toBe("1,00 zł");
    expect(cache.getKnownOffers(BOOK).map((offer) => offer.slug)).toEqual([
      "x",
    ]);
  });
});
