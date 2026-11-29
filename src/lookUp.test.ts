import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Book } from "./book";
import { bookPriceFor } from "./bookPriceFor";
import type { Country } from "./countries";
import { lookUp } from "./lookUp";
import { LookupError } from "./lookupError";

vi.mock("./bookPriceFor", () => ({ bookPriceFor: vi.fn() }));

const country: Country = {
  countryCode: "c0",
  countryName: "Country 0",
  currencyCode: "usd",
};

const book: Book = {
  format: "ebook",
  slug: "good-omens",
  language: "en",
  title: "Good Omens",
  authors: ["Neil Gaiman", "Terry Pratchett"],
};

describe("lookUp", () => {
  beforeEach(() => vi.mocked(bookPriceFor).mockReset());

  it("gives the store's price", async () => {
    vi.mocked(bookPriceFor).mockResolvedValue({
      status: "not-found",
      url: "c0",
    });

    expect(await lookUp(country, book)).toEqual({
      status: "not-found",
      url: "c0",
    });
    expect(bookPriceFor).toHaveBeenCalledWith(country, book);
  });

  it("gives a failed price, and logs the technical detail, when the lookup throws", async () => {
    const log = vi.spyOn(globalThis, "l");
    vi.mocked(bookPriceFor).mockRejectedValueOnce(
      new LookupError("blocked", "HTTP 429"),
    );

    expect(await lookUp(country, book)).toEqual({
      status: "failed",
      kind: "blocked",
      message: "Kobo is limiting lookups, try again in a few minutes",
    });
    expect(log).toHaveBeenCalledWith(
      "failed to load price for",
      "c0",
      "HTTP 429",
    );
    log.mockRestore();
  });

  it("tells why a lookup failed, in words for people", async () => {
    vi.mocked(bookPriceFor).mockRejectedValueOnce(
      new LookupError("timeout", "slow"),
    );
    vi.mocked(bookPriceFor).mockRejectedValueOnce(new Error("captcha"));

    expect(await lookUp(country, book)).toEqual({
      status: "failed",
      kind: "timeout",
      message: "Kobo took too long to answer",
    });
    expect(await lookUp(country, book)).toEqual({
      status: "failed",
      kind: "unknown",
      message: "Something went wrong",
    });
  });
});
