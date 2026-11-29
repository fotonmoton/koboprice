import { describe, expect, it } from "vitest";
import { forEachLimited } from "./forEachLimited";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("forEachLimited", () => {
  it("runs the task once for every item", async () => {
    const seen: number[] = [];

    await forEachLimited([0, 1, 2, 3, 4, 5, 6], 2, async (item) => {
      seen.push(item);
    });

    expect(seen.sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("never has more tasks in flight than the limit", async () => {
    let running = 0;
    let peak = 0;

    await forEachLimited([...Array(9).keys()], 3, async () => {
      running++;
      peak = Math.max(peak, running);
      await sleep(5);
      running--;
    });

    expect(peak).toBe(3);
  });

  it("does nothing for an empty list", async () => {
    let calls = 0;

    await forEachLimited([], 2, async () => {
      calls++;
    });

    expect(calls).toBe(0);
  });
});
