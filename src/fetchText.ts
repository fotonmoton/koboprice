import { LookupError } from "./lookupError";

const TIMEOUT_MS = 10_000;

// Downloads a page as text. Resolves to null when it doesn't exist; rejects
// with a LookupError that says why when it can't be loaded (network error,
// timeout, Kobo limiting us, a server error), so callers can tell those apart
// from a page that simply has no price.
export const fetchText = async (url: string): Promise<string | null> => {
  l("going to", url);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });

    if (response.status === 404) return null;

    // 429: too many requests. 403: usually Kobo's bot protection.
    if (response.status === 429 || response.status === 403) {
      throw new LookupError("blocked", `HTTP ${response.status} for ${url}`);
    }
    if (!response.ok) {
      throw new LookupError("server", `HTTP ${response.status} for ${url}`);
    }

    return await response.text();
  } catch (error) {
    if (error instanceof LookupError) throw error;

    throw new LookupError(
      controller.signal.aborted ? "timeout" : "network",
      `${error} for ${url}`,
    );
  } finally {
    clearTimeout(timer);
  }
};
