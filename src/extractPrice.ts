import { fetchDocument } from "./fetchDocument";
import { parsePrice } from "./parsePrice";

// Downloads a Kobo book page and reads its price. Resolves to null when the
// page doesn't exist or has no price; rejects when it can't be loaded.
export const extractPrice = async (url: string): Promise<string | null> => {
  const page = await fetchDocument(url);
  const price = page ? parsePrice(page) : null;

  l("price on", url, "is", price);

  return price;
};
