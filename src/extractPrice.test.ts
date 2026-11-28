// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { extractPrice } from "./extractPrice";

const URL = "https://www.kobo.com/pl/en/ebook/some-book";

const page = (price: string) =>
  `<p data-testid="price"><span class="text-title-m-bold">${price}</span></p>`;

const respond = (status: number, body = "") =>
  vi.fn(async () => new Response(body, { status }));

describe("extractPrice", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("reads the price from the downloaded page", async () => {
    const fetchMock = respond(200, page("29,99 zł"));
    vi.stubGlobal("fetch", fetchMock);

    expect(await extractPrice(URL)).toBe("29,99 zł");
    expect(fetchMock).toHaveBeenCalledWith(URL, expect.anything());
  });

  it("returns null when the page has no price", async () => {
    vi.stubGlobal("fetch", respond(200, "<main>no buy box</main>"));
    expect(await extractPrice(URL)).toBeNull();
  });

  it("returns null when the page doesn't exist", async () => {
    vi.stubGlobal("fetch", respond(404));
    expect(await extractPrice(URL)).toBeNull();
  });

  it("rejects on a server error, so it isn't mistaken for 'no price'", async () => {
    vi.stubGlobal("fetch", respond(503));
    await expect(extractPrice(URL)).rejects.toMatchObject({ kind: "server" });
  });

  it("rejects when the network fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );
    await expect(extractPrice(URL)).rejects.toMatchObject({ kind: "network" });
  });

  it("gives up on a page that never answers", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise((_resolve, reject) => {
            init.signal?.addEventListener("abort", () =>
              reject(new DOMException("aborted", "AbortError")),
            );
          }),
      ),
    );

    const result = extractPrice(URL);
    const assertion = expect(result).rejects.toMatchObject({ kind: "timeout" });
    await vi.advanceTimersByTimeAsync(10_000);
    await assertion;
  });
});
