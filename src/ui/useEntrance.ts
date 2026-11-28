import { useState } from "preact/hooks";

// A row fades and rises in when it first shows, and again when `kind` changes
// (a retry replaces a failed row with its result). Re-ordering the list moves
// rows without replaying it: `enter` turns false as soon as the animation ends.
// Spread `onAnimationEnd` on the same element that gets the `kp-row-in` class.
export const useEntrance = (kind: string) => {
  const [seen, setSeen] = useState<string>();

  return {
    enter: seen !== kind,
    onAnimationEnd: (event: AnimationEvent) => {
      if (event.target === event.currentTarget) setSeen(kind);
    },
  };
};
