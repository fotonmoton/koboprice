// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { parsePrice } from "./parsePrice";

const parse = (html: string) =>
  parsePrice(new DOMParser().parseFromString(html, "text/html"));

// The shapes below are trimmed from real kobo.com pages (2026-11-28).

// New layout, as served by most stores (here: Poland). Note the non-breaking
// space inside the price.
const newLayout = `
  <div data-testid="buypad-state-alc">
    <p class="flex flex-col" data-testid="price">
      <span class="text-red uppercase">Save 18 %</span>
      <span class="text-black-65">List Price: <span class="line-through">90,34&nbsp;zł</span>.</span>
      <span class="flex gap-3xsmall items-end">
        <span class="text-title-m-bold">74,12&nbsp;zł</span>
        <span class="text-title-s-bold"></span>
      </span>
    </p>
  </div>`;

// Older layout (us, tw): the price span is empty, the data is in a JSON
// attribute of the primary product block.
const oldLayout = (
  priceDetails: unknown,
  wrapper = "item-primary-metadata",
) => {
  const config = JSON.stringify({
    productId: "98713dcf-2467-4d91-9347-eacfb1c951b5",
    productType: "Book",
    priceDetails,
  }).replace(/"/g, "&quot;");
  return `
    <div class="${wrapper} book-primary-metadata">
      <div class="kobo-gizmo item-detail item-detail-actions"
           data-kobo-gizmo="ItemDetailActions"
           data-kobo-gizmo-config="${config}"></div>
      <div class="active-price">Price:
        <span class="price" data-bind="text: priceDetails.displayPrice"></span>
      </div>
    </div>`;
};

const usPrice = {
  listPrice: "$22.40",
  displayPrice: "$18.39",
  displayCurrency: "USD",
  currency: "USD",
};

// A store that doesn't sell this edition: a normal product page, no buy box.
const notSold = `
  <header data-testid="header"></header>
  <script type="application/ld+json">{"@type":"BreadcrumbList"}</script>
  <main><h1>A Court of Splintered Harmony</h1></main>`;

describe("parsePrice", () => {
  it("reads the price from the new layout", () => {
    expect(parse(newLayout)).toBe("74,12 zł");
  });

  it("reads the price from the old layout's JSON when the span is empty", () => {
    expect(parse(oldLayout(usPrice))).toBe("$18.39");
  });

  it("returns null for a page without a price", () => {
    expect(parse(notSold)).toBeNull();
  });

  it("only trusts the primary product block in the old layout", () => {
    // e.g. another product further down the page
    expect(parse(oldLayout(usPrice, "recommended-item"))).toBeNull();
  });

  it("ignores JSON that has no usable price", () => {
    expect(parse(oldLayout({ listPrice: "$22.40" }))).toBeNull();
    expect(parse(oldLayout({ displayPrice: "  " }))).toBeNull();
    expect(parse(oldLayout({ displayPrice: 18.39 }))).toBeNull();
    expect(parse(oldLayout(null))).toBeNull();
  });

  it("doesn't throw on a broken config attribute", () => {
    const broken = `
      <div class="item-primary-metadata">
        <div data-kobo-gizmo-config="{not json"></div>
      </div>`;
    expect(parse(broken)).toBeNull();
  });

  it("skips a broken config and uses the next one", () => {
    const html = `
      <div class="item-primary-metadata">
        <div data-kobo-gizmo-config="{not json"></div>
        <div data-kobo-gizmo-config="{&quot;priceDetails&quot;:{&quot;displayPrice&quot;:&quot;NT$613&quot;}}"></div>
      </div>`;
    expect(parse(html)).toBe("NT$613");
  });
});
