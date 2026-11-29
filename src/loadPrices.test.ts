import { describe, expect, it, vi } from "vitest";
import type { StorePrice } from "./bookPriceFor";
import type { Country } from "./countries";
import { loadPrices, lookUp } from "./loadPrices";
import { LookupError } from "./lookupError";

const countries = (count: number): Country[] =>
  Array.from({ length: count }, (_, i) => ({
    countryCode: `c${i}`,
    countryName: `Country ${i}`,
    currencyCode: "usd",
  }));

const notFound = (country: Country): StorePrice => ({
  status: "not-found",
  url: country.countryCode,
});

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("lookUp", () => {
  const [country] = countries(1);

  it("gives the store's price", async () => {
    expect(await lookUp(country, async (c) => notFound(c))).toEqual(
      notFound(country),
    );
  });

  it("gives a failed price, and logs the technical detail, when the lookup throws", async () => {
    const log = vi.spyOn(globalThis, "l");

    const price = await lookUp(country, async () => {
      throw new LookupError("blocked", "HTTP 429");
    });

    expect(price).toEqual({
      status: "failed",
      kind: "blocked",
      message: "Kobo is limiting lookups, try again in a few minutes",
    });
    expect(log).toHaveBeenCalledWith(
      "failed to load price for",
      "c0",
      "HTTP 429",
    );
    log.mockRestore();
  });
});

describe("loadPrices", () => {
  it("reports every country once", async () => {
    const reported: string[] = [];

    await loadPrices(
      countries(7),
      async (c) => notFound(c),
      (c) => {
        reported.push(c.countryCode);
      },
    );

    expect(reported.sort()).toEqual(countries(7).map((c) => c.countryCode));
  });

  it("never has more lookups in flight than the limit", async () => {
    let running = 0;
    let peak = 0;

    await loadPrices(
      countries(9),
      async (c) => {
        running++;
        peak = Math.max(peak, running);
        await sleep(5);
        running--;
        return notFound(c);
      },
      () => {},
      3,
    );

    expect(peak).toBe(3);
  });

  it("defaults to two lookups at a time", async () => {
    let running = 0;
    let peak = 0;

    await loadPrices(
      countries(6),
      async (c) => {
        running++;
        peak = Math.max(peak, running);
        await sleep(5);
        running--;
        return notFound(c);
      },
      () => {},
    );

    expect(peak).toBe(2);
  });

  it("reports a failed price and carries on when a lookup throws", async () => {
    const results = new Map<string, StorePrice>();

    await loadPrices(
      countries(4),
      async (c) => {
        if (c.countryCode === "c1") throw new Error("captcha");
        return notFound(c);
      },
      (c, price) => results.set(c.countryCode, price),
    );

    expect(results.size).toBe(4);
    expect(results.get("c1")).toEqual({
      status: "failed",
      kind: "unknown",
      message: "Something went wrong",
    });
    expect(results.get("c3")?.status).toBe("not-found");
  });

  it("tells why a lookup failed, in words for people", async () => {
    const results = new Map<string, StorePrice>();

    await loadPrices(
      countries(3),
      async (c) => {
        if (c.countryCode === "c0") throw new LookupError("timeout", "slow");
        if (c.countryCode === "c1")
          throw new LookupError("blocked", "HTTP 429");
        return notFound(c);
      },
      (c, price) => results.set(c.countryCode, price),
    );

    expect(results.get("c0")).toEqual({
      status: "failed",
      kind: "timeout",
      message: "Kobo took too long to answer",
    });
    expect(results.get("c1")).toEqual({
      status: "failed",
      kind: "blocked",
      message: "Kobo is limiting lookups, try again in a few minutes",
    });
  });

  it("does nothing for an empty list", async () => {
    await expect(
      loadPrices(
        [],
        async (c) => notFound(c),
        () => {},
      ),
    ).resolves.toBeUndefined();
  });
});
