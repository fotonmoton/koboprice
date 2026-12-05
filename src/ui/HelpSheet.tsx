import { useEffect, useRef } from "preact/hooks";

const TITLE_ID = "kp-help-title";

type HelpSheetProps = {
  open: boolean;
  onClose: () => void;
};

// A short explanation for people who only want the lowest price: why a store
// can have no price, and what to do by hand. It covers the panel (the content
// behind is dimmed) and is closed with "Got it" or Esc.
export const HelpSheet = ({ open, onClose }: HelpSheetProps) => {
  const ok = useRef<HTMLButtonElement>(null);

  // the sheet blocks the panel behind it, so focus goes into the sheet
  useEffect(() => {
    if (open) ok.current?.focus({ preventScroll: true });
  }, [open]);

  return (
    <div
      class="group/sheet kp-sheet kp-help"
      data-open={open ? "" : undefined}
      role="dialog"
      aria-modal="true"
      aria-labelledby={TITLE_ID}
    >
      <div class="kp-sheet-card kp-help-card">
        <h2 id={TITLE_ID} class="kp-help-title">
          Prices differ by country
        </h2>
        <div class="grid gap-2">
          <p class="kp-help-intro">
            Kobo has a separate store for each country, and the same book can
            cost different amounts in{" "}each.
          </p>
          <p class="kp-help-text">
            Some books are listed more than once, for example by different
            publishers, and each listing is sold only in some countries. So “No
            price found” can simply mean that listing isn’t sold there.
          </p>
        </div>
        <p class="kp-help-text">
          To check by hand, open that country’s Kobo store, search for the title
          and author, and pick the one with the same format, ebook or audiobook.
        </p>
        <p class="kp-help-text">
          Don’t need some stores? Turn them off in Settings. They’re skipped, so
          prices load faster.
        </p>
        <p class="kp-help-tip">
          If Kobo pauses our lookups, wait a few minutes and try again.
        </p>
        <button ref={ok} type="button" class="kp-help-ok" onClick={onClose}>
          Got it
        </button>
      </div>
    </div>
  );
};
