import { useEffect, useRef } from "preact/hooks";
import type { Country } from "../countries";
import { COUNTRIES } from "../countries";
import { XIcon } from "./icons";
import { ScrollList } from "./ScrollList";

const TITLE_ID = "kp-settings-title";

// The row pitch: a 36px chip with 12px of padding above and below, and the
// 2px gap between rows.
const ROW_PITCH = 62;

// alphabetical, so a store is easy to find among the 46
const STORES = [...COUNTRIES].sort((a, b) =>
  a.countryName.localeCompare(b.countryName),
);

// A store and its switch. The whole line is the switch. The last store that
// is on can't be turned off: there would be nothing to search.
const StoreLine = ({
  store,
  on,
  locked,
  onToggle,
}: {
  store: Country;
  on: boolean;
  locked: boolean;
  onToggle: () => void;
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={on}
    disabled={locked}
    class="kp-store"
    onClick={onToggle}
  >
    <span class="kp-store-info">
      <span class="kp-chip">{store.countryCode.toUpperCase()}</span>
      <span class="kp-row-text">
        <span class="kp-row-name">{store.countryName}</span>
        <span class="kp-row-sub">
          {on ? (
            <>
              kobo.com/{store.countryCode}
              <span class="kp-store-sep" aria-hidden="true">
                -
              </span>
              <span class="sr-only">, </span>
              {store.currencyCode.toUpperCase()}
            </>
          ) : (
            "Skipped"
          )}
        </span>
      </span>
    </span>
    <span class="kp-switch" aria-hidden="true">
      <span class="kp-switch-knob" />
    </span>
  </button>
);

type SettingsSheetProps = {
  open: boolean;
  // country codes of the stores turned off
  skipped: string[];
  onToggle: (countryCode: string) => void;
  onTurnAllOn: () => void;
  onClose: () => void;
};

// Which stores to search, over the panel like the help sheet. A switch takes
// effect at once (and is saved); the stores are skipped from the next search.
export const SettingsSheet = ({
  open,
  skipped,
  onToggle,
  onTurnAllOn,
  onClose,
}: SettingsSheetProps) => {
  const close = useRef<HTMLButtonElement>(null);

  // the sheet blocks the panel behind it, so focus goes into the sheet
  useEffect(() => {
    if (open) close.current?.focus({ preventScroll: true });
  }, [open]);

  const onCount = STORES.length - skipped.length;

  return (
    <div
      class="group/sheet kp-sheet"
      data-open={open ? "" : undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby={TITLE_ID}
    >
      <div class="kp-sheet-card kp-settings-card">
        <div class="kp-settings-head">
          <h2 id={TITLE_ID} class="kp-settings-title">
            Stores to search
          </h2>
          <button
            ref={close}
            type="button"
            aria-label="Close"
            class="kp-icon-btn kp-sheet-icon-btn"
            onClick={onClose}
          >
            <XIcon class="size-4" />
          </button>
        </div>

        <ScrollList step={ROW_PITCH * 3} class="kp-settings-list">
          {STORES.map((store) => {
            const on = !skipped.includes(store.countryCode);
            return (
              <StoreLine
                key={store.countryCode}
                store={store}
                on={on}
                locked={on && onCount === 1}
                onToggle={() => onToggle(store.countryCode)}
              />
            );
          })}
        </ScrollList>

        <div class="kp-settings-foot">
          <button
            type="button"
            class="kp-btn-dark"
            disabled={!skipped.length}
            onClick={onTurnAllOn}
          >
            Turn all on
          </button>
          <button type="button" class="kp-btn-done" onClick={onClose}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
