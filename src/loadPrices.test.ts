import { describe, expect, it } from "vitest";
import type { StorePrice } from "./bookPriceFor";
import type { Country } from "./countries";
import { loadPrices } from "./loadPrices";
import "./logger";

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
    expect(results.get("c1")).toEqual({ status: "failed", message: "captcha" });
    expect(results.get("c3")?.status).toBe("not-found");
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
