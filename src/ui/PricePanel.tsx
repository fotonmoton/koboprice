import type { ComponentChildren, Ref } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import type { LoadState, PricedRow, StoreRow } from "../usePrices";
import { HelpSheet } from "./HelpSheet";
import { CheckIcon, CircleHelpIcon, RefreshCwIcon, XIcon } from "./icons";
import { PriceGroup } from "./PriceGroup";
import { PriceRow } from "./PriceRow";
import { ScrollList } from "./ScrollList";
import { SkeletonRow } from "./SkeletonRow";

const IconButton = ({
  label,
  onClick,
  disabled,
  popup,
  buttonRef,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  // the button opens a dialog
  popup?: boolean;
  buttonRef?: Ref<HTMLButtonElement>;
  children: ComponentChildren;
}) => (
  <button
    ref={buttonRef}
    type="button"
    aria-label={label}
    aria-haspopup={popup ? "dialog" : undefined}
    disabled={disabled}
    onClick={onClick}
    class="kp-icon-btn"
  >
    {children}
  </button>
);

// The row pitch: a 36px chip with 12px of padding above and below, and the
// 2px gap between rows.
const ROW_PITCH = 62;

export const PANEL_ID = "kp-panel";

// The list is only there while loading and once loaded.
export const showsList = (state: LoadState) =>
  state === "loading" || state === "done";

// How many placeholder rows follow the loaded ones while loading.
const SKELETONS = 6;

// What the header says once every store has reported back: how many stores
// failed if any did (their rows have a Retry), else how many have a price.
export const doneLabel = (rows: StoreRow[]) => {
  const failed = rows.filter((row) => row.price?.status === "failed").length;
  if (failed) return `Done · ${failed} failed`;

  const priced = rows.filter((row) => row.price?.status === "loaded").length;
  if (!priced) return "Done · no prices found";
  return `Done · ${priced} ${priced === 1 ? "country" : "countries"}`;
};

type PricePanelProps = {
  state: LoadState;
  // 0..1
  progress: number;
  rows: StoreRow[];
  // the cheapest store, one of `rows`
  best?: PricedRow;
  onLoad: () => void;
  onRetry: (countryCode: string) => void;
  onClose: () => void;
  // the help sheet over the panel
  helping: boolean;
  onHelp: () => void;
  onHelpClose: () => void;
};

export const PricePanel = ({
  state,
  progress,
  rows,
  best,
  onLoad,
  onRetry,
  onClose,
  helping,
  onHelp,
  onHelpClose,
}: PricePanelProps) => {
  const looked = rows.filter((row) => row.price);

  // One group is open at a time. Until one is picked, it is the cheapest store's.
  const [picked, setPicked] = useState<string | null>();
  const openCode = picked === undefined ? best?.countryCode : picked;

  // when the help sheet closes, focus goes back to the button that opened it
  const helpButton = useRef<HTMLButtonElement>(null);
  const wasHelping = useRef(false);
  useEffect(() => {
    if (wasHelping.current && !helping) {
      helpButton.current?.focus({ preventScroll: true });
    }
    wasHelping.current = helping;
  }, [helping]);

  return (
    <div id={PANEL_ID} role="dialog" aria-label="Kobo prices" class="kp-panel">
      {/* what the help sheet covers can't be reached while it is open */}
      <div class="kp-panel-body" inert={helping}>
        {/* the header changes with the state, and its content swaps in */}
        <div class="kp-header" data-s={state}>
          {state === "idle" && (
            <button type="button" onClick={onLoad} class="kp-load-btn">
              Load prices
            </button>
          )}

          {(state === "loading" || state === "done") && (
            <>
              {state === "loading" ? (
                <div
                  class="kp-progress"
                  role="progressbar"
                  aria-label="Loading prices"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(progress * 100)}
                >
                  <div
                    class="kp-progress-bar"
                    style={{ transform: `scaleX(${progress})` }}
                  />
                </div>
              ) : (
                // a status, so a screen reader says when the search is over
                <div class="kp-done" role="status">
                  <span class="kp-done-check">
                    <CheckIcon class="size-4" />
                  </span>
                  <span class="truncate">{doneLabel(rows)}</span>
                </div>
              )}
              <IconButton
                label="Reload prices"
                onClick={onLoad}
                disabled={state === "loading"}
              >
                <RefreshCwIcon class="size-4" />
              </IconButton>
            </>
          )}

          {state === "error" && (
            <>
              <span class="kp-alert-text">Couldn't load prices</span>
              <button type="button" onClick={onLoad} class="kp-retry-btn">
                Retry
              </button>
            </>
          )}

          <IconButton
            label="How this works"
            onClick={onHelp}
            popup
            buttonRef={helpButton}
          >
            <CircleHelpIcon class="size-4" />
          </IconButton>

          <IconButton label="Close" onClick={onClose}>
            <XIcon class="size-4" />
          </IconButton>
        </div>

        {showsList(state) && (
          <ScrollList step={ROW_PITCH * 3}>
            {looked.map((row) =>
              row.price?.status === "loaded" && row.price.offers.length > 1 ? (
                <PriceGroup
                  key={row.countryCode}
                  row={row}
                  offers={row.price.offers}
                  best={row === best}
                  open={row.countryCode === openCode}
                  onToggle={() =>
                    setPicked(
                      row.countryCode === openCode ? null : row.countryCode,
                    )
                  }
                />
              ) : (
                <PriceRow
                  key={row.countryCode}
                  row={row}
                  best={row === best}
                  onRetry={onRetry}
                />
              ),
            )}
            {state === "loading" &&
              Array.from(
                { length: Math.min(SKELETONS, rows.length - looked.length) },
                (_, i) => <SkeletonRow key={`skeleton-${i}`} />,
              )}
          </ScrollList>
        )}
      </div>

      <HelpSheet open={helping} onClose={onHelpClose} />
    </div>
  );
};
