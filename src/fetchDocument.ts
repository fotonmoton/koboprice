import { fetchText } from "./fetchText";

// Downloads a Kobo page and parses it (without running it: no scripts, no
// images). Resolves to null when the page doesn't exist; rejects with a
// LookupError when it can't be loaded, see fetchText.
export const fetchDocument = async (url: string): Promise<Document | null> => {
  const text = await fetchText(url);

  return text === null
    ? null
    : new DOMParser().parseFromString(text, "text/html");
};
