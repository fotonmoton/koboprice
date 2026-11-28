import { useState } from "preact/hooks";
import type { StoreRow } from "../usePrices";
import { ArrowUpRightIcon, RotateCwIcon } from "./icons";

// A store's row: a link to its page for the book, or for a store that failed
// a button that looks it up again. `best` marks the cheapest store.
type PriceRowProps = {
  row: StoreRow;
  best: boolean;
  onRetry: (countryCode: string) => void;
};

export const PriceRow = ({ row, best, onRetry }: PriceRowProps) => {
  const { countryCode, countryName, price, url, retrying } = row;
  const chip = <span class="kp-chip">{countryCode.toUpperCase()}</span>;

  // A row fades and rises in when it first shows, and again when its result
  // replaces another (a retry). Re-ordering the list moves rows without
  // replaying it: the class is dropped as soon as the animation has ended.
  const kind = price?.status ?? "none";
  const [seen, setSeen] = useState<string>();
  const enter = seen !== kind;
  const rowClass = (extra = "") =>
    `group/row kp-row ${enter ? "kp-row-in" : ""} ${extra}`;
  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.target === event.currentTarget) setSeen(kind);
  };

  if (price?.status === "failed") {
    return (
      <button
        type="button"
        class={rowClass(retrying ? "pointer-events-none opacity-50" : "")}
        onAnimationEnd={onAnimationEnd}
        aria-label={`${countryName} failed to load, retry`}
        disabled={retrying}
        onClick={() => onRetry(countryCode)}
      >
        {chip}
        <span class="kp-row-text">
          <span class="kp-row-name">{countryName}</span>
          <span class="kp-row-error">{price.message}</span>
        </span>
        <span class="kp-row-retry">Retry</span>
        <RotateCwIcon
          class={`-ms-1 size-3.5 flex-none text-kp-red-text ${retrying ? "animate-spin" : ""}`}
        />
      </button>
    );
  }

  if (price?.status === "loaded") {
    return (
      <a
        class={rowClass()}
        onAnimationEnd={onAnimationEnd}
        href={url}
        target="_blank"
        rel="noopener"
        data-best={best ? "" : undefined}
        aria-label={`${countryName} ${price.usd.formatted}, open store`}
      >
        {chip}
        <span class="kp-row-text">
          <span class="kp-row-name">{countryName}</span>
          <span class="kp-row-sub">{price.localPrice}</span>
        </span>
        <span class="kp-row-price">{price.usd.formatted}</span>
        <ArrowUpRightIcon class="kp-arrow" />
      </a>
    );
  }

  // no edition of the book has a price in this store
  return (
    <a
      class={rowClass()}
      onAnimationEnd={onAnimationEnd}
      href={url}
      target="_blank"
      rel="noopener"
      aria-label={`${countryName}, no price found, open store`}
    >
      {chip}
      <span class="kp-row-text">
        <span class="kp-row-name-muted">{countryName}</span>
        <span class="kp-row-sub">No price found</span>
      </span>
      <ArrowUpRightIcon class="kp-arrow" />
    </a>
  );
};
