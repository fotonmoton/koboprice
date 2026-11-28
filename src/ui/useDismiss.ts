import type { RefObject } from "preact";
import { useEffect } from "preact/hooks";

const isMobile = () => matchMedia("(max-width: 600px)").matches;

// A click outside `area` calls `onClose` while `open`, and so does Esc unless
// `onEscape` says what it does instead (it closes the help sheet first). On
// small screens the panel is a sheet over a dimmed page, and that page (the
// scrim) closes it.
export const useDismiss = (
  open: boolean,
  onClose: () => void,
  area: RefObject<HTMLElement | null>,
  onEscape: () => void = onClose,
) => {
  useEffect(() => {
    if (!open) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onEscape();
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
  }, [open, onClose, onEscape, area]);
};
