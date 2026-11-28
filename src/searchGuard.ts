import { LookupError } from "./lookupError";

// Kobo limits searches much harder than book pages: after a few hundred it
// answers HTTP 429 to every search for a long while. So searches go one at a
// time with a pause between them, and once one is refused no more are sent
// until a new load (or a retry) starts.
const GAP_MS = 1000;

let queue: Promise<unknown> = Promise.resolve();
let blocked = false;
let lastSearchEnded = 0;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// Forget a refusal: call when the person starts a new load or a retry.
export const resetSearchGuard = () => {
  blocked = false;
};

// Tell the guard that Kobo refused a search whose answer is used all the same
// (one page of several that failed): no more searches until a reset, as if the
// search had thrown a "blocked" error.
export const blockSearches = () => {
  blocked = true;
};

// Runs `search` when it is its turn. Rejects with a "blocked" LookupError,
// without calling `search`, when an earlier search was refused.
export const guardedSearch = <T>(search: () => Promise<T>): Promise<T> => {
  const result = queue.then(async () => {
    if (blocked) {
      throw new LookupError("blocked", "an earlier search was refused");
    }

    const wait = lastSearchEnded + GAP_MS - Date.now();
    if (wait > 0) await sleep(wait);

    try {
      return await search();
    } catch (error) {
      if (error instanceof LookupError && error.kind === "blocked") {
        blocked = true;
      }
      throw error;
    } finally {
      lastSearchEnded = Date.now();
    }
  });

  queue = result.catch(() => undefined);

  return result;
};
