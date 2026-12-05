import type { Country } from "./countries";

// The stores the user turned off in Settings, by country code. Kept as the
// skipped ones (not the searched ones), so a store added later is searched.
const SKIPPED_KEY = "KOBOPRICE_SKIPPED";

export const readSkipped = (): string[] => {
  try {
    const stored = JSON.parse(localStorage.getItem(SKIPPED_KEY) ?? "[]");
    return Array.isArray(stored)
      ? stored.filter((code) => typeof code === "string")
      : [];
  } catch {
    // storage is blocked or holds garbage: search every store
    return [];
  }
};

export const writeSkipped = (codes: string[]) => {
  try {
    localStorage.setItem(SKIPPED_KEY, JSON.stringify(codes));
  } catch {
    // storage is full or blocked: the choice lasts until the page is left
  }
};

export const storesToSearch = (countries: Country[], skipped: string[]) =>
  countries.filter((country) => !skipped.includes(country.countryCode));
