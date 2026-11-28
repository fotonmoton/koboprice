// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { isInLibrary } from "./isInLibrary";

const page = (html: string) =>
  new DOMParser().parseFromString(html, "text/html");

describe("isInLibrary", () => {
  it("sees the old layout's Read now button", () => {
    expect(isInLibrary(page('<a class="read-now">Read now</a>'))).toBe(true);
  });

  it("sees the new layout's Read now button", () => {
    expect(
      isInLibrary(page('<a data-testid="buypad-readnow">Read now</a>')),
    ).toBe(true);
  });

  it("says no for a book that can still be bought", () => {
    expect(
      isInLibrary(page('<a data-testid="buypad-buynow">Buy now</a>')),
    ).toBe(false);
  });
});
