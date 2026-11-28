import type { ComponentChildren } from "preact";
import type { LoadState, StoreRow } from "../usePrices";
import { CircleAlertIcon, RefreshCwIcon, XIcon } from "./icons";
import { PriceRow } from "./PriceRow";
import { ScrollList } from "./ScrollList";

const IconButton = ({
  label,
  onClick,
  disabled,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ComponentChildren;
}) => (
  <button
    type="button"
    aria-label={label}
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

type PricePanelProps = {
  state: LoadState;
  // 0..1
  progress: number;
  rows: StoreRow[];
  onLoad: () => void;
  onRetry: (countryCode: string) => void;
  onClose: () => void;
};

export const PricePanel = ({
  state,
  progress,
  rows,
  onLoad,
  onRetry,
  onClose,
}: PricePanelProps) => {
  const looked = rows.filter((row) => row.price);
  const best = looked.find((row) => row.price?.status === "loaded");

  return (
    <div id={PANEL_ID} role="dialog" aria-label="Kobo prices" class="kp-panel">
      {/* the header changes with the state, and its content swaps in */}
      <div class="kp-header">
        {state === "idle" && (
          <button type="button" onClick={onLoad} class="kp-load-btn">
            Load prices
          </button>
        )}

        {(state === "loading" || state === "done") && (
          <>
            <div class="kp-progress">
              <div
                class="kp-progress-bar"
                style={{ transform: `scaleX(${progress})` }}
              />
            </div>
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
            <span class="kp-alert-dot">
              <CircleAlertIcon class="size-4" />
            </span>
            <span class="kp-alert-text">Couldn't load prices</span>
            <button type="button" onClick={onLoad} class="kp-retry-btn">
              Retry
            </button>
          </>
        )}

        <IconButton label="Close" onClick={onClose}>
          <XIcon class="size-4" />
        </IconButton>
      </div>

      {showsList(state) && (
        <ScrollList step={ROW_PITCH * 3}>
          {looked.map((row) => (
            <PriceRow
              key={row.countryCode}
              row={row}
              best={row === best}
              onRetry={onRetry}
            />
          ))}
        </ScrollList>
      )}
    </div>
  );
};
