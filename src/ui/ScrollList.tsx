import type { ComponentChildren } from "preact";
import { useEffect, useRef, useState } from "preact/hooks";
import { ChevronDownIcon } from "./icons";

type ScrollListProps = {
  // how far the "more" button scrolls
  step: number;
  children: ComponentChildren;
};

export const ScrollList = ({ step, children }: ScrollListProps) => {
  const list = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ up: false, down: false });
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const el = list.current;
    if (!el) return;

    const update = () => {
      const up = el.scrollTop > 4;
      const down = el.scrollTop + el.clientHeight < el.scrollHeight - 4;

      setEdges((current) =>
        current.up === up && current.down === down ? current : { up, down },
      );
      if (up) setScrolled(true);
    };

    update();
    el.addEventListener("scroll", update, { passive: true });

    // rows arriving change the content's height, the window changes the list's
    const observer = new ResizeObserver(update);
    observer.observe(el);
    if (content.current) observer.observe(content.current);

    return () => {
      el.removeEventListener("scroll", update);
      observer.disconnect();
    };
  }, []);

  const scrollDown = () => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    list.current?.scrollBy({
      top: step,
      behavior: reduced ? "auto" : "smooth",
    });
  };

  return (
    <div class="relative min-h-0 flex-1">
      <div
        ref={list}
        class="kp-list"
        data-up={edges.up ? "" : undefined}
        data-down={edges.down ? "" : undefined}
      >
        <div ref={content} class="grid gap-0.5">
          {children}
        </div>
      </div>

      <button
        type="button"
        class="kp-more"
        data-show={edges.down ? "" : undefined}
        aria-label="Scroll for more stores"
        aria-hidden={!edges.down}
        tabIndex={edges.down ? 0 : -1}
        onClick={scrollDown}
      >
        <ChevronDownIcon
          class={scrolled ? "kp-more-icon" : "kp-more-icon kp-bob"}
        />
      </button>
    </div>
  );
};
