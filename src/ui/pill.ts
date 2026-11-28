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

// What a screen reader says for the button, which otherwise would only read
// "62%" or "$7.43". `detail` is the progress while loading, the best price
// when done.
export const pillAriaLabel = (state: PillState, detail?: string) =>
  ({
    idle: "Kobo prices",
    loading: `Kobo prices, loading${detail ? ` ${detail}` : ""}`,
    done: detail
      ? `Kobo prices, cheapest ${detail}`
      : "Kobo prices, no prices found",
    owned: "Kobo prices, this book is in your library",
    error: "Kobo prices, couldn't load, press to retry",
  })[state];

// The cheapest store that has a price: rows come sorted, cheapest first.
export const bestRow = (rows: StoreRow[]) =>
  rows.find((row) => row.price?.status === "loaded");
