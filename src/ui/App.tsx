import { useCallback, useRef, useState } from "preact/hooks";
import type { Book } from "../book";
import { usePrices } from "../usePrices";
import { PricePanel, showsList } from "./PricePanel";
import { bestRow, pillState } from "./pill";
import { TriggerPill } from "./TriggerPill";
import { useDismiss } from "./useDismiss";
import { useInLibrary } from "./useInLibrary";

export const App = ({ book }: { book: Book }) => {
  const { rows, progress, state, load, retry } = usePrices(book);
  const [open, setOpen] = useState(false);

  const [helping, setHelping] = useState(false);

  const close = useCallback(() => {
    setOpen(false);
    setHelping(false);
  }, []);
  const closeHelp = useCallback(() => setHelping(false), []);
  const shell = useRef<HTMLDivElement>(null);
  // Esc closes the help sheet first, then the panel
  useDismiss(open, close, shell, helping ? closeHelp : close);

  const owned = useInLibrary();

  const best = bestRow(rows);
  const bestPrice = best?.price?.status === "loaded" ? best.price : undefined;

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
        data-fill={open && showsList(state) ? "" : undefined}
      >
        <TriggerPill
          state={pillState(state, owned)}
          open={open}
          progress={progress}
          best={
            best && bestPrice
              ? {
                  code: best.countryCode.toUpperCase(),
                  usd: bestPrice.usd.formatted,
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
          onLoad={load}
          onRetry={retry}
          onClose={close}
          helping={helping}
          onHelp={() => setHelping(true)}
          onHelpClose={closeHelp}
        />
      </div>
    </>
  );
};
