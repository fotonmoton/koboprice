// @vitest-environment happy-dom
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Book } from "./book";
import { findEditions } from "./editions";
import { fetchDocument } from "./fetchDocument";

vi.mock("./fetchDocument", () => ({ fetchDocument: vi.fn() }));

const book: Book = {
  format: "ebook",
  slug: "good-omens",
  language: "en",
  title: "Good Omens",
  authors: ["Neil Gaiman", "Terry Pratchett"],
};

const authors = `<a href="/author/neil-gaiman">Neil Gaiman</a> <a href="/author/terry-pratchett">Terry Pratchett</a>`;

const resultsPage = (
  items: { path: string; title: string; authors?: string }[],
) =>
  new DOMParser().parseFromString(
    items
      .map(
        (i) => `
          <div>
            <a data-testid="title" href="${i.path}">${i.title}</a>
            <div>${i.authors ?? authors}</div>
          </div>`,
      )
      .join(""),
    "text/html",
  );

describe("findEditions", () => {
  beforeEach(() => {
    vi.mocked(fetchDocument).mockReset();
  });

  it("searches the store for the title and authors", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(resultsPage([]));

    await findEditions("au", book);

    expect(fetchDocument).toHaveBeenCalledWith(
      "https://www.kobo.com/au/en/search?query=Good%20Omens%20Neil%20Gaiman%20Terry%20Pratchett",
    );
  });

  it("returns the slugs of the editions of this book", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      resultsPage([
        { path: "/pl/en/ebook/good-omens-1", title: "Good Omens" },
        { path: "/pl/en/ebook/good-omens", title: "Good Omens" },
      ]),
    );

    expect(await findEditions("pl", book)).toEqual([
      "good-omens-1",
      "good-omens",
    ]);
  });

  it("leaves out other formats, other titles and other authors", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(
      resultsPage([
        { path: "/pl/en/audiobook/good-omens-10", title: "Good Omens" },
        {
          path: "/pl/en/ebook/good-omens-script-book",
          title: "Good Omens Script Book",
        },
        {
          path: "/pl/en/ebook/good-omens-analysis",
          title: "Good Omens",
          authors: `<a href="/author/bright-summaries">Bright Summaries</a>`,
        },
        { path: "/pl/en/ebook/good-omens-1", title: "Good Omens" },
      ]),
    );

    expect(await findEditions("pl", book)).toEqual(["good-omens-1"]);
  });

  it("finds nothing when the search page doesn't exist", async () => {
    vi.mocked(fetchDocument).mockResolvedValue(null);
    expect(await findEditions("pl", book)).toEqual([]);
  });

  it("doesn't search for a book whose title or authors are unknown", async () => {
    expect(await findEditions("pl", { ...book, title: "" })).toEqual([]);
    expect(await findEditions("pl", { ...book, authors: [] })).toEqual([]);
    expect(fetchDocument).not.toHaveBeenCalled();
  });

  it("rejects when the search can't be loaded", async () => {
    vi.mocked(fetchDocument).mockRejectedValue(new Error("HTTP 429"));
    await expect(findEditions("pl", book)).rejects.toThrow("HTTP 429");
  });
});
