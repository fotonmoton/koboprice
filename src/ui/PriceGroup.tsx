import { useId, useRef } from "preact/hooks";
import type { ConvertedPrice } from "../convertPrice";
import type { StoreRow } from "../usePrices";
import { ChevronDownIcon } from "./icons";
import { scrollBehavior } from "./motion";
import { useEntrance } from "./useEntrance";

// One thing to buy in a store: an edition of the book in a medium, with its price.
export type Offer = {
  id: string;
  edition: string;
  medium: "Ebook" | "Audiobook";
  url: string;
  localPrice: string;
  usd: ConvertedPrice;
};

// as long as a group takes to open or close (.kp-sub in kp.css)
const OPEN_MS = 260;

export const cheapestOffer = (offers: Offer[]) =>
  offers.reduce((a, b) => (b.usd.intValue < a.usd.intValue ? b : a));

type PriceGroupProps = {
  row: StoreRow;
  offers: Offer[];
  // the cheapest store
  best: boolean;
  open: boolean;
  onToggle: () => void;
};

// A store that sells the book as several offers: a row that opens a list of
// them, each a link to its page. The row shows the cheapest price.
export const PriceGroup = ({
  row,
  offers,
  best,
  open,
  onToggle,
}: PriceGroupProps) => {
  const { countryCode, countryName } = row;
  const id = useId();
  const group = useRef<HTMLDivElement>(null);
  const { enter, onAnimationEnd } = useEntrance("group");
  const cheapest = cheapestOffer(offers);

  const toggle = () => {
    onToggle();

    // An opened group goes to the top of the list, so its offers are in view.
    // The group that was open closes as this one opens, which moves it, so
    // wait for the animation (kp.css, .kp-sub) before looking where it is.
    const el = group.current;
    if (!open && el) {
      setTimeout(() => {
        el.closest(".kp-list")?.scrollTo({
          top: Math.max(0, el.offsetTop - 4),
          behavior: scrollBehavior(),
        });
      }, OPEN_MS);
    }
  };

  return (
    <div
      ref={group}
      class={`group/grp kp-group ${enter ? "kp-row-in" : ""}`}
      data-open={open ? "" : undefined}
      onAnimationEnd={onAnimationEnd}
    >
      <button
        type="button"
        class="group/row kp-group-trigger"
        data-best={best ? "" : undefined}
        aria-expanded={open}
        aria-controls={id}
        aria-label={`${countryName}, from ${cheapest.usd.formatted}, ${offers.length} prices`}
        onClick={toggle}
      >
        <span class="kp-chip">{countryCode.toUpperCase()}</span>
        <span class="kp-row-text">
          <span class="kp-row-name">{countryName}</span>
          <span class="kp-row-meta">{offers.length} prices</span>
        </span>
        <span class="kp-row-price">{cheapest.usd.formatted}</span>
        <ChevronDownIcon class="kp-chevron" />
      </button>

      <div id={id} class="kp-sub">
        <div class="kp-sub-clip">
          <div class="kp-sub-list">
            {offers.map((offer) => (
              <a
                key={offer.id}
                class="group/offer kp-offer"
                href={offer.url}
                target="_blank"
                rel="noopener"
                data-best={best && offer === cheapest ? "" : undefined}
                aria-label={`${countryName}, ${offer.edition}, ${offer.medium}, ${offer.usd.formatted}, open store in a new tab`}
              >
                <span class="kp-row-text">
                  <span class="kp-offer-name">{offer.edition}</span>
                  <span class="kp-offer-meta">{offer.medium}</span>
                </span>
                <span class="kp-offer-prices">
                  <span class="kp-offer-usd">{offer.usd.formatted}</span>
                  <span class="kp-offer-meta">{offer.localPrice}</span>
                </span>
              </a>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
