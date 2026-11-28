import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchText } from "./fetchText";

const URL = "https://www.kobo.com/pl/en/ebook/some-book";

const respond = (status: number, body = "") =>
  vi.fn(async () => new Response(body, { status }));

describe("fetchText", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("returns the text of the page", async () => {
    const fetchMock = respond(200, "<p>hello</p>");
    vi.stubGlobal("fetch", fetchMock);

    expect(await fetchText(URL)).toBe("<p>hello</p>");
    expect(fetchMock).toHaveBeenCalledWith(URL, expect.anything());
  });

  it("returns null for a page that doesn't exist", async () => {
    vi.stubGlobal("fetch", respond(404));
    expect(await fetchText(URL)).toBeNull();
  });

  it.each([429, 403])("says Kobo is limiting us on HTTP %i", async (status) => {
    vi.stubGlobal("fetch", respond(status));

    await expect(fetchText(URL)).rejects.toMatchObject({
      kind: "blocked",
      message: "Kobo is limiting lookups, try again in a few minutes",
    });
  });

  it.each([500, 502, 503])(
    "says Kobo had a problem on HTTP %i",
    async (status) => {
      vi.stubGlobal("fetch", respond(status));

      await expect(fetchText(URL)).rejects.toMatchObject({
        kind: "server",
        detail: `HTTP ${status} for ${URL}`,
      });
    },
  );

  it("says it couldn't reach Kobo when the request fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => {
        throw new TypeError("Failed to fetch");
      }),
    );

    await expect(fetchText(URL)).rejects.toMatchObject({ kind: "network" });
  });

  it("says it couldn't reach Kobo when the answer breaks off", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        status: 200,
        ok: true,
        text: async () => {
          throw new TypeError("terminated");
        },
      })),
    );

    await expect(fetchText(URL)).rejects.toMatchObject({ kind: "network" });
  });

  it("gives up on a page that never answers, after 10 seconds", async () => {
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

    const result = fetchText(URL);
    const assertion = expect(result).rejects.toMatchObject({
      kind: "timeout",
      message: "Kobo took too long to answer",
    });

    await vi.advanceTimersByTimeAsync(9_999);
    await vi.advanceTimersByTimeAsync(1);
    await assertion;
  });
});
