import type { BookPrice } from "./bookPriceFor";
import { COUNTRIES } from "./countries";
import type { Rates } from "./rates";

export type SelectedCountries = Record<string, boolean>;

type CacheState = {
  books: Record<string, BookPrice>;
  rates: Rates | null;
  countries: SelectedCountries;
};

const CACHE_PREFIX = "KOBOPRICE";

const initCountries = (): SelectedCountries =>
  Object.fromEntries(COUNTRIES.map(({ countryCode }) => [countryCode, true]));

export const initCache = () => {
  if (!localStorage.getItem(CACHE_PREFIX)) {
    setState({
      books: {},
      rates: null,
      countries: initCountries(),
    });
  }
};
export const getState = () =>
  JSON.parse(localStorage.getItem(CACHE_PREFIX) ?? "null") as CacheState;
export const setState = (s: CacheState) =>
  localStorage.setItem(CACHE_PREFIX, JSON.stringify(s));
export const getRates = () => getState().rates;
export const cacheRates = (rates: Rates) => setState({ ...getState(), rates });
export const getBookPrice = (url: string): BookPrice | undefined =>
  getState().books[url];
export const cacheBookPrice = (price: BookPrice, url: string) => {
  const state = getState();
  state.books[url] = price;
  setState(state);
};
export const getSelectedCountries = () =>
  getState().countries || initCountries();
export const cacheSelectedCountries = (countries: SelectedCountries) => {
  const state = getState();
  state.countries = countries;
  setState(state);
};
