// Reads the price of the book a Kobo product page is about, as the text the
// store shows ("74,12 zł"). Returns null when the page has no price, which is
// what a store that doesn't sell this edition serves: a normal page without a
// buy box.
//
// Kobo serves the price in one of two ways, and both are in the HTML as
// fetched (no JavaScript needed):

// Current layout: plain text in the buy box.
const NEW_LAYOUT_PRICE = '[data-testid="price"] .text-title-m-bold';

// Older layout (still used by some stores, e.g. us and tw): the price element
// is empty until Kobo's scripts fill it in, but the data they use is in a JSON
// attribute on the primary product block. Only that block is read: the page
// can hold other products with their own prices.
const OLD_LAYOUT_CONFIG = ".item-primary-metadata [data-kobo-gizmo-config]";
const OLD_LAYOUT_CONFIG_ATTRIBUTE = "data-kobo-gizmo-config";

const fromNewLayout = (page: ParentNode) =>
  page.querySelector(NEW_LAYOUT_PRICE)?.textContent?.trim() || null;

const fromOldLayout = (page: ParentNode) => {
  for (const element of page.querySelectorAll(OLD_LAYOUT_CONFIG)) {
    try {
      const config = JSON.parse(
        element.getAttribute(OLD_LAYOUT_CONFIG_ATTRIBUTE) ?? "",
      );
      const price = config?.priceDetails?.displayPrice;
      if (typeof price === "string" && price.trim()) return price.trim();
    } catch {
      // not the JSON we are looking for
    }
  }
  return null;
};

export const parsePrice = (page: ParentNode): string | null =>
  fromNewLayout(page) ?? fromOldLayout(page);
