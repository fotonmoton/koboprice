import "./logger";

import { useCallback, useEffect, useState } from "preact/hooks";
import { cacheSelectedCountries, getSelectedCountries } from "./cache";

export const useSelectedCountries = () => {
  const [selected, setSelected] = useState(() => getSelectedCountries());

  useEffect(() => cacheSelectedCountries(selected), [selected]);

  const toggleCountry = useCallback(
    (countryCode: string) =>
      setSelected({ ...selected, [countryCode]: !selected[countryCode] }),
    [selected],
  );

  const isSelected = useCallback(
    (countryCode: string) => !!selected[countryCode],
    [selected],
  );

  return {
    selected,
    toggleCountry,
    isSelected,
  };
};
