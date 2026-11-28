const TIMEOUT_MS = 10_000;

// Downloads a Kobo page and parses it. Resolves to null when the page doesn't
// exist; rejects when it can't be loaded (network error, timeout, a server
// error), so callers can tell the two apart.
export const fetchDocument = async (url: string): Promise<Document | null> => {
  l("going to", url);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  try {
    const response = await fetch(url, { signal: controller.signal });

    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);

    // the page is parsed but never run: no scripts, no images
    return new DOMParser().parseFromString(await response.text(), "text/html");
  } finally {
    clearTimeout(timer);
  }
};
