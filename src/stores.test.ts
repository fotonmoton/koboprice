import { afterEach, describe, expect, it, vi } from "vitest";
import { COUNTRIES } from "./countries";
import { readSkipped, storesToSearch, writeSkipped } from "./stores";

const KEY = "KOBOPRICE_SKIPPED";

const memoryStorage = (initial: Record<string, string> = {}) => {
  const data = new Map(Object.entries(initial));
  return {
    data,
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
  };
};

afterEach(() => vi.unstubAllGlobals());

describe("skipped stores", () => {
  it("are none until some are turned off", () => {
    vi.stubGlobal("localStorage", memoryStorage());
    expect(readSkipped()).toEqual([]);
  });

  it("are read back as they were saved", () => {
    const storage = memoryStorage();
    vi.stubGlobal("localStorage", storage);
    writeSkipped(["pl", "tr"]);
    expect(storage.data.get(KEY)).toBe('["pl","tr"]');
    expect(readSkipped()).toEqual(["pl", "tr"]);
  });

  it("are none when the storage holds garbage", () => {
    vi.stubGlobal("localStorage", memoryStorage({ [KEY]: "{not json" }));
    expect(readSkipped()).toEqual([]);

    vi.stubGlobal("localStorage", memoryStorage({ [KEY]: '{"pl":true}' }));
    expect(readSkipped()).toEqual([]);

    vi.stubGlobal("localStorage", memoryStorage({ [KEY]: '["pl",3]' }));
    expect(readSkipped()).toEqual(["pl"]);
  });

  it("are none, and saving does nothing, when the storage is blocked", () => {
    const blocked = () => {
      throw new Error("SecurityError");
    };
    vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
    expect(readSkipped()).toEqual([]);
    expect(() => writeSkipped(["pl"])).not.toThrow();
  });
});

describe("storesToSearch", () => {
  it("leaves out the skipped stores and keeps the order", () => {
    const stores = storesToSearch(COUNTRIES, ["ca", "pl"]);
    expect(stores).toHaveLength(COUNTRIES.length - 2);
    expect(stores.map((s) => s.countryCode).slice(0, 2)).toEqual(["us", "in"]);
    expect(stores.some((s) => s.countryCode === "pl")).toBe(false);
  });
});
