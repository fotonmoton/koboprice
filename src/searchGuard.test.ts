import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./fetchDocument", () => ({ fetchDocument: vi.fn() }));

// The guard keeps its state per module instance, so every test gets a fresh
// one, and the LookupError class and the fetch have to come from the same
// module instance.
const fresh = async () => {
  vi.resetModules();
  const guard = await import("./searchGuard");
  const { LookupError } = await import("./lookupError");
  const { fetchDocument } = await import("./fetchDocument");
  // Kobo refuses the next page asked for
  const refuse = () =>
    vi
      .mocked(fetchDocument)
      .mockRejectedValueOnce(new LookupError("blocked", "HTTP 429"));
  return { ...guard, LookupError, refuse };
};

// a search that reads one page
const readPage = (fetchPage: (url: string) => Promise<unknown>) =>
  fetchPage("https://www.kobo.com/pl/en/search?query=x");

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("search guard", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 10, 28, 12));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("runs the first search at once", async () => {
    const { guardedSearch } = await fresh();

    await expect(guardedSearch(async () => "found")).resolves.toBe("found");
  });

  it("waits a second between searches", async () => {
    const { guardedSearch } = await fresh();
    const starts: number[] = [];
    const search = async () => {
      starts.push(Date.now());
    };

    const first = guardedSearch(search);
    const second = guardedSearch(search);
    const third = guardedSearch(search);
    await vi.advanceTimersByTimeAsync(2_000);
    await Promise.all([first, second, third]);

    expect(starts[1] - starts[0]).toBeGreaterThanOrEqual(1_000);
    expect(starts[2] - starts[1]).toBeGreaterThanOrEqual(1_000);
  });

  it("never runs two searches at once, in the order asked", async () => {
    const { guardedSearch } = await fresh();
    let running = 0;
    let peak = 0;
    const order: number[] = [];
    const search = (id: number) => async () => {
      running++;
      peak = Math.max(peak, running);
      await sleep(300);
      running--;
      order.push(id);
    };

    const all = [1, 2, 3, 4].map((id) => guardedSearch(search(id)));
    await vi.advanceTimersByTimeAsync(10_000);
    await Promise.all(all);

    expect(peak).toBe(1);
    expect(order).toEqual([1, 2, 3, 4]);
  });

  it("passes on what the search returns and what it throws", async () => {
    const { guardedSearch, LookupError } = await fresh();

    const failing = guardedSearch(async () => {
      throw new LookupError("timeout");
    });
    await expect(failing).rejects.toMatchObject({ kind: "timeout" });
  });

  describe("when Kobo refuses a search", () => {
    it("sends no more searches, and says why", async () => {
      const { guardedSearch, refuse } = await fresh();
      const later = vi.fn(async () => "found");

      refuse();
      await expect(guardedSearch(readPage)).rejects.toMatchObject({
        kind: "blocked",
      });

      await expect(guardedSearch(later)).rejects.toMatchObject({
        kind: "blocked",
        message: "Kobo is limiting lookups, try again in a few minutes",
      });
      expect(later).not.toHaveBeenCalled();
    });

    it("also stops the searches already waiting their turn", async () => {
      const { guardedSearch, refuse } = await fresh();
      const waiting = vi.fn(async () => "found");

      refuse();
      const refused = guardedSearch(readPage);
      const queued = guardedSearch(waiting);
      const assertions = Promise.all([
        expect(refused).rejects.toMatchObject({ kind: "blocked" }),
        expect(queued).rejects.toMatchObject({ kind: "blocked" }),
      ]);
      await vi.advanceTimersByTimeAsync(2_000);
      await assertions;

      expect(waiting).not.toHaveBeenCalled();
    });

    it("sends no more searches after a refused page, though the search went on without it", async () => {
      const { guardedSearch, refuse } = await fresh();
      const later = vi.fn(async () => "found");

      refuse();
      await expect(
        guardedSearch(async (fetchPage) => {
          await readPage(fetchPage).catch(() => {});
          return "what was got";
        }),
      ).resolves.toBe("what was got");

      await expect(guardedSearch(later)).rejects.toMatchObject({
        kind: "blocked",
      });
      expect(later).not.toHaveBeenCalled();
    });

    it("searches again after a reset (a new load or a retry)", async () => {
      const { guardedSearch, resetSearchGuard, refuse } = await fresh();

      refuse();
      await expect(guardedSearch(readPage)).rejects.toThrow();

      resetSearchGuard();

      const next = guardedSearch(async () => "found");
      await vi.advanceTimersByTimeAsync(1_000);
      await expect(next).resolves.toBe("found");
    });
  });

  it("keeps searching after a page fails another way", async () => {
    const { guardedSearch, LookupError } = await fresh();
    const { fetchDocument } = await import("./fetchDocument");
    vi.mocked(fetchDocument).mockRejectedValueOnce(new LookupError("timeout"));

    await expect(guardedSearch(readPage)).rejects.toThrow();

    const next = guardedSearch(async () => "found");
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(next).resolves.toBe("found");
  });

  it("keeps going after a search that threw an unexpected error", async () => {
    const { guardedSearch } = await fresh();

    await expect(
      guardedSearch(async () => {
        throw new Error("oops");
      }),
    ).rejects.toThrow("oops");

    const next = guardedSearch(async () => "found");
    await vi.advanceTimersByTimeAsync(1_000);
    await expect(next).resolves.toBe("found");
  });
});
