import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./logger";

const storage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

const apiResponse = { date: "2026-11-28", usd: { pln: 4, eur: 0.9 } };

// getRate keeps its cache per module instance, so every test gets a fresh one.
const freshRates = async () => {
  vi.resetModules();
  vi.stubGlobal("localStorage", storage());
  return import("./rates");
};

describe("getRate", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("downloads rates once and reuses them", async () => {
    const fetchMock = vi.fn(async () => ({ json: async () => apiResponse }));
    vi.stubGlobal("fetch", fetchMock);
    const { getRate } = await freshRates();

    expect(await getRate("pln")).toBe(4);
    expect(await getRate("eur")).toBe(0.9);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("returns 0 when rates can't be downloaded", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new Error("offline");
      }),
    );
    const { getRate } = await freshRates();

    expect(await getRate("pln")).toBe(0);
  });
});
