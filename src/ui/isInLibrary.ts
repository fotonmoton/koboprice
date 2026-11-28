// Is the book on this page already in the person's Kobo library?
export const isInLibrary = (page: ParentNode = document) =>
  // Old layout
  page.querySelector(".read-now") !== null ||
  // New layout
  page.querySelector('[data-testid="buypad-readnow"]') !== null;
