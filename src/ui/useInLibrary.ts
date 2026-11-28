import { useEffect, useState } from "preact/hooks";
import { isInLibrary } from "./isInLibrary";

// Is the book in the person's library? Kobo fills in the page after we start
// (its Read now button can appear late), so the page is watched for changes,
// at most once per frame.
export const useInLibrary = () => {
  const [owned, setOwned] = useState(() => isInLibrary());

  useEffect(() => {
    let frame = 0;

    const check = () => {
      frame = 0;
      setOwned(isInLibrary());
    };

    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(check);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    check();

    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, []);

  return owned;
};
