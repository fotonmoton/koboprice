import { useCallback, useState } from "preact/hooks";
import { readSkipped, writeSkipped } from "../stores";

// The stores turned off in Settings, saved as soon as they change.
export const useSkipped = () => {
  const [skipped, setSkipped] = useState(readSkipped);

  // from the latest list, so quick toggles in a row all count
  const update = useCallback((change: (codes: string[]) => string[]) => {
    setSkipped((current) => {
      const next = change(current);
      writeSkipped(next);
      return next;
    });
  }, []);

  const toggle = useCallback(
    (code: string) =>
      update((codes) =>
        codes.includes(code)
          ? codes.filter((skippedCode) => skippedCode !== code)
          : [...codes, code],
      ),
    [update],
  );

  const turnAllOn = useCallback(() => update(() => []), [update]);

  return { skipped, toggle, turnAllOn };
};
