import currency from "currency.js";
import { LookupError } from "./lookupError";

export type ConvertedPrice = {
  intValue: number;
  formatted: string;
};

// The amount in a price as Kobo shows it ("PHP1,290.79", "1.076,51 TL",
// "$14.229", "1 290,00 Kč") as a plain number string ("1290.79"), or null
// when there is none. Every country writes numbers its own way, so instead of
// knowing each currency:
//  - the amount is the first run of digits and separators (. , and spaces),
//    which skips symbols and codes such as "S$", "kr." or "PHP"
//  - if the last separator is followed by one or two digits, it is the decimal
//    point; with three digits ("14.229", "34,900") it is a thousands separator
//  - every other separator, and every space, is a thousands separator
const amountIn = (price: string): string | null => {
  const found = price.match(/\d[\d.,\u00a0\u202f' ]*/);
  if (!found) return null;

  const number = found[0]
    .replace(/[\u00a0\u202f' ]/g, "")
    .replace(/[.,]+$/, "");
  const last = Math.max(number.lastIndexOf("."), number.lastIndexOf(","));

  if (last === -1) return number;

  const fraction = number.slice(last + 1);
  const whole = number.slice(0, last).replace(/[.,]/g, "");

  return fraction.length <= 2 ? `${whole}.${fraction}` : `${whole}${fraction}`;
};

// Turns the price text as Kobo shows it into USD, given how many units of its
// currency make one USD. Throws a "parse" LookupError when there is no amount.
export const convertPrice = (price: string, rate: number): ConvertedPrice => {
  const amount = amountIn(price);

  if (amount === null)
    throw new LookupError("parse", `no amount in "${price}"`);

  const converted = currency(amount).divide(rate);

  l("converted price", price, "at", rate, converted);

  return {
    intValue: converted.intValue,
    formatted: converted.format(),
  };
};
