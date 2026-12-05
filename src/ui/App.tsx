import { useCallback, useMemo, useRef, useState } from "preact/hooks";
import type { Book } from "../book";
import { COUNTRIES } from "../countries";
import { storesToSearch } from "../stores";
import { usePrices } from "../usePrices";
import { PricePanel, showsList } from "./PricePanel";
import { pillState } from "./pill";
import { TriggerPill } from "./TriggerPill";
import { useDismiss } from "./useDismiss";
import { useInLibrary } from "./useInLibrary";
import { useSkipped } from "./useSkipped";

export const App = ({ book }: { book: Book }) => {
  const { skipped, toggle, turnAllOn } = useSkipped();
  const countries = useMemo(
    () => storesToSearch(COUNTRIES, skipped),
    [skipped],
  );
  const { rows, best, progress, state, load, retry } = usePrices(
    book,
    countries,
  );
  const [open, setOpen] = useState(false);

  const [helping, setHelping] = useState(false);
  const [setting, setSetting] = useState(false);

  const close = useCallback(() => {
    setOpen(false);
    setHelping(false);
    setSetting(false);
  }, []);
  const closeHelp = useCallback(() => setHelping(false), []);
  const closeSettings = useCallback(() => setSetting(false), []);
  const shell = useRef<HTMLDivElement>(null);
  // Esc closes an open sheet first, then the panel
  useDismiss(
    open,
    close,
    shell,
    helping ? closeHelp : setting ? closeSettings : close,
  );

  const owned = useInLibrary();

  return (
    <>
      <div
        class="kp-scrim"
        data-on={open ? "" : undefined}
        onClick={close}
        aria-hidden="true"
      />
      <div
        ref={shell}
        class="group/shell kp-shell"
        data-open={open ? "" : undefined}
        // the list, and the settings sheet, take the whole height on small screens
        data-fill={open && (showsList(state) || setting) ? "" : undefined}
      >
        <TriggerPill
          state={pillState(state, owned)}
          open={open}
          progress={progress}
          best={
            best
              ? {
                  code: best.countryCode.toUpperCase(),
                  usd: best.price.usd.formatted,
                }
              : undefined
          }
          // a failed load is retried straight from the button
          onClick={() => (state === "error" ? load() : setOpen(true))}
        />
        <PricePanel
          state={state}
          progress={progress}
          rows={rows}
          best={best}
          onLoad={load}
          onRetry={retry}
          onClose={close}
          helping={helping}
          onHelp={() => setHelping(true)}
          onHelpClose={closeHelp}
          setting={setting}
          onSettings={() => setSetting(true)}
          onSettingsClose={closeSettings}
          skipped={skipped}
          onToggleStore={toggle}
          onTurnAllOn={turnAllOn}
        />
      </div>
    </>
  );
};
