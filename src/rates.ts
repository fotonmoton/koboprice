import { cacheRates, getRates } from "./cache";
import { fetchText } from "./fetchText";
import { LookupError } from "./lookupError";

export type Rates = {
  date: string;
  usd: Record<string, number>;
};

const RATES_URL =
  "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json";

const downloadRates = async (): Promise<Rates> => {
  try {
    const text = await fetchText(RATES_URL);
    const rates = text === null ? null : JSON.parse(text);

    if (typeof rates?.usd !== "object" || rates.usd === null) {
      throw new Error("unexpected format");
    }

    cacheRates(rates);
    return rates;
  } catch (error) {
    throw new LookupError("rates", `${error}`);
  }
};

// Everyone waiting for the rates shares one download.
let download: Promise<Rates> | undefined;

const loadRates = () => {
  download ??= downloadRates().finally(() => {
    download = undefined;
  });
  return download;
};

// How many units of `currency` make one USD. Rejects with a "rates"
// LookupError when the rates can't be had, never with a made-up number.
export const getRate = async (currency: string): Promise<number> => {
  const rates = getRates() ?? (await loadRates());
  const rate = rates.usd[currency];

  if (!(rate > 0)) {
    throw new LookupError("rates", `no exchange rate for ${currency}`);
  }

  return rate;
};
