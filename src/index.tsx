import "./logger";
import { readBook } from "./book";
import { App } from "./ui/App";
import { mount } from "./ui/mount";

l("starting...");

const book = readBook(document, location.pathname);

if (book) {
  l("book", book);
  mount(<App book={book} />);
} else {
  l("not a book page, nothing to do");
}
