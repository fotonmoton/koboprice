import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";

const isMobile = () => matchMedia("(max-width: 600px)").matches;

// Esc, and a click outside `area`, call `onClose` while `open`. On small screens
// the panel is a sheet over a dimmed page, and that page (the scrim) closes it.
export const useDismiss = (
  open: boolean,
  onClose: () => void,
  area: RefObject<HTMLElement | null>,
) => {
  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    const onPointerDown = (event: PointerEvent) => {
      const inside =
        area.current && event.composedPath().includes(area.current);
      if (!inside && !isMobile()) onClose();
    };

    addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);

    return () => {
      removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [open, onClose, area]);
};
