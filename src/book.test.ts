// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { bookPageUrl, readBook, searchPageUrl } from "./book";

const page = (html: string) =>
  new DOMParser().parseFromString(html, "text/html");

// The shapes below are trimmed from real kobo.com pages (2026-11-28). The
// title and the authors are in one block; other people's books come later.

// New layout (here: Poland).
const newLayout = `
  <main>
    <div class="!text-center">
      <h1>A Court of Splintered Harmony</h1>
      <div class="flex"><span class="flex">
        <a class="!outline-none" href="/author/sarah-j-maas">Sarah J. Maas</a>
      </span></div>
    </div>
    <section><a href="/author/someone-else">Someone Else</a></section>
  </main>`;

// Older layout (us, tw): title and authors are further apart.
const oldLayout = `
  <div class="primary-left-container">
    <div class="item-info">
      <h1 class="title">Good Omens</h1>
      <div class="about"><p class="author"><span class="authors">
        <span class="visible-contributors">
          <a class="contributor-name" href="/us/en/author/neil-gaiman">Neil Gaiman</a>,
          <a class="contributor-name" href="/us/en/author/terry-pratchett">Terry Pratchett</a>
        </span>
      </span></p></div>
    </div>
  </div>
  <div class="recommended"><a href="/us/en/author/other">Other Author</a></div>`;

describe("readBook", () => {
  it("reads the book from the new layout", () => {
    expect(
      readBook(page(newLayout), "/pl/en/ebook/a-court-of-splintered-harmony"),
    ).toEqual({
      format: "ebook",
      slug: "a-court-of-splintered-harmony",
      language: "en",
      title: "A Court of Splintered Harmony",
      authors: ["Sarah J. Maas"],
    });
  });

  it("reads several authors from the old layout, and nobody else", () => {
    expect(readBook(page(oldLayout), "/us/en/ebook/good-omens")).toMatchObject({
      title: "Good Omens",
      authors: ["Neil Gaiman", "Terry Pratchett"],
    });
  });

  it("reads audiobooks, whatever the page language", () => {
    expect(
      readBook(page(newLayout), "/pl/pl/audiobook/some-book-2"),
    ).toMatchObject({
      format: "audiobook",
      slug: "some-book-2",
      language: "pl",
    });
  });

  it("collapses whitespace and counts an author once", () => {
    const html = `
      <div>
        <h1>  A   Long
          Title </h1>
        <a href="/author/x">Ann  Author</a>
        <a href="/author/x">Ann Author</a>
      </div>`;
    expect(readBook(page(html), "/us/en/ebook/t")).toMatchObject({
      title: "A Long Title",
      authors: ["Ann Author"],
    });
  });

  it("doesn't count narrators or translators as authors", () => {
    const html = `
      <div>
        <h1>Title</h1>
        <a href="/author/ann">Ann Author</a>
        <a href="/narrator/nick">Nick Narrator</a>
        <a href="/translator/tess">Tess Translator</a>
      </div>`;
    expect(readBook(page(html), "/us/en/audiobook/t")?.authors).toEqual([
      "Ann Author",
    ]);
  });

  it("doesn't guess authors from elsewhere on the page", () => {
    const html = `
      <body>
        <div><h1>Title</h1></div>
        <div><a href="/author/ann">Ann Author</a></div>
      </body>`;
    expect(readBook(page(html), "/us/en/ebook/t")).toMatchObject({
      title: "Title",
      authors: [],
    });
  });

  it("leaves title and authors empty when the page has none", () => {
    expect(readBook(page("<main></main>"), "/us/en/ebook/t")).toMatchObject({
      title: "",
      authors: [],
    });
  });

  it("returns null for a page that isn't a book", () => {
    expect(readBook(page(newLayout), "/us/en/search")).toBeNull();
    expect(readBook(page(newLayout), "/us/en/ebooks/romance-2")).toBeNull();
    expect(readBook(page(newLayout), "/")).toBeNull();
  });
});

describe("urls", () => {
  const book = {
    format: "audiobook" as const,
    slug: "some-book-2",
    language: "en",
    title: "Some Book",
    authors: ["Ann Author"],
  };

  it("builds a book page url for any store", () => {
    expect(bookPageUrl("pl", book)).toBe(
      "https://www.kobo.com/pl/en/audiobook/some-book-2",
    );
  });

  it("builds a search url with the query encoded", () => {
    expect(searchPageUrl("au", "en", "Good Omens Neil Gaiman & Terry")).toBe(
      "https://www.kobo.com/au/en/search?query=Good%20Omens%20Neil%20Gaiman%20%26%20Terry",
    );
  });

  it("builds the url of a later page of the results", () => {
    expect(searchPageUrl("au", "en", "Good Omens", 1)).toBe(
      "https://www.kobo.com/au/en/search?query=Good%20Omens",
    );
    expect(searchPageUrl("au", "en", "Good Omens", 3)).toBe(
      "https://www.kobo.com/au/en/search?query=Good%20Omens&pagenumber=3",
    );
  });
});
