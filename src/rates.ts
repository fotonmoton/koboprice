import { isToday } from "date-fns";
import { cacheRates, getRates } from "./cache";

export type Rates = {
  date: string;
  usd: Record<string, number>;
};

export const baseCurrency = "usd";

export const loadCurrencyRates = async (): Promise<Rates | null> => {
  try {
    const url = `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/${baseCurrency}.json`;
    l("loading currency rates", url);
    const res = await fetch(url);
    return await res.json();
  } catch (e) {
    l("loadCurrencyRates", e);
    return null;
  }
};

export const getRate = async (currency: string) => {
  const cached = getRates();

  if (cached && isToday(cached.date)) {
    l("found rates in cache", cached);

    return cached[baseCurrency][currency];
  }

  const newRates = await loadCurrencyRates();

  if (!newRates) {
    l("failed to download rates");
    return 0;
  }

  l("new rates", newRates);

  cacheRates(newRates);

  return newRates[baseCurrency][currency];
};
