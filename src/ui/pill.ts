import type { LoadState, StoreRow } from "../usePrices";

// What the collapsed button shows. "owned" (the book is already in the
// person's library) only changes how an idle or finished load looks: the
// button still opens the same list, and real activity (loading, an error) is
// always shown as it is.
export type PillState = "idle" | "loading" | "done" | "error" | "owned";

export const pillState = (load: LoadState, owned: boolean): PillState => {
  if (load === "error" || load === "loading") return load;
  if (owned) return "owned";
  return load === "done" ? "done" : "idle";
};

export const pillAriaLabel = (owned: boolean) =>
  owned ? "Kobo prices, this book is in your library" : "Kobo prices";

// The cheapest store that has a price: rows come sorted, cheapest first.
export const bestRow = (rows: StoreRow[]) =>
  rows.find((row) => row.price?.status === "loaded");
