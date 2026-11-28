import { parsePrice } from "./parsePrice";

const TIMEOUT_MS = 10_000;

// Downloads a Kobo page and reads its price. Resolves to null when the page
// doesn't exist or has no price; rejects when it can't be loaded (network
// error, timeout, a server error), so the caller can tell the two apart.
export const extractPrice = async (url: string): Promise<string | null> => {
  l("going to", url);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });

    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);

    // the page is parsed but never run: no scripts, no images
    const page = new DOMParser().parseFromString(
      await response.text(),
      "text/html",
    );
    const price = parsePrice(page);

    l("price on", url, "is", price);

    return price;
  } finally {
    clearTimeout(timer);
  }
};
