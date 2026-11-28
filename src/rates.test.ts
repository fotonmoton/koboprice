import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const storage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

const apiResponse = { date: "2026-11-28", usd: { pln: 4, eur: 0.9, usd: 1 } };

const answer = (body: unknown, status = 200) =>
  vi.fn(async () => new Response(JSON.stringify(body), { status }));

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
    const fetchMock = answer(apiResponse);
    vi.stubGlobal("fetch", fetchMock);
    const { getRate } = await freshRates();

    expect(await getRate("pln")).toBe(4);
    expect(await getRate("eur")).toBe(0.9);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("shares one download between lookups waiting at the same time", async () => {
    const fetchMock = answer(apiResponse);
    vi.stubGlobal("fetch", fetchMock);
    const { getRate } = await freshRates();

    const rates = await Promise.all([
      getRate("pln"),
      getRate("eur"),
      getRate("usd"),
    ]);

    expect(rates).toEqual([4, 0.9, 1]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  describe("when there is no rate to give", () => {
    it("says so when the download fails, instead of returning 0", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          throw new TypeError("Failed to fetch");
        }),
      );
      const { getRate } = await freshRates();

      await expect(getRate("pln")).rejects.toMatchObject({
        kind: "rates",
        message: "Couldn't get exchange rates",
      });
    });

    it("says so when the rates service answers with an error", async () => {
      vi.stubGlobal("fetch", answer({}, 500));
      const { getRate } = await freshRates();

      await expect(getRate("pln")).rejects.toMatchObject({ kind: "rates" });
    });

    it("says so when the answer isn't the rates", async () => {
      vi.stubGlobal("fetch", answer({ unexpected: true }));
      const { getRate } = await freshRates();

      await expect(getRate("pln")).rejects.toMatchObject({ kind: "rates" });
    });

    it("says so for a currency the rates don't have", async () => {
      vi.stubGlobal("fetch", answer(apiResponse));
      const { getRate } = await freshRates();

      await expect(getRate("xyz")).rejects.toMatchObject({
        kind: "rates",
        detail: "no exchange rate for xyz",
      });
    });

    it("says so for a rate that is zero", async () => {
      vi.stubGlobal("fetch", answer({ date: "x", usd: { pln: 0 } }));
      const { getRate } = await freshRates();

      await expect(getRate("pln")).rejects.toMatchObject({ kind: "rates" });
    });

    it("tries again next time after a failed download", async () => {
      const { getRate } = await freshRates();

      vi.stubGlobal(
        "fetch",
        vi.fn(async () => {
          throw new TypeError("offline");
        }),
      );
      await expect(getRate("pln")).rejects.toMatchObject({ kind: "rates" });

      vi.stubGlobal("fetch", answer(apiResponse));
      expect(await getRate("pln")).toBe(4);
    });
  });
});
