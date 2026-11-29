import { describe, expect, it } from "vitest";
import { convertPrice } from "./convertPrice";
import { COUNTRIES } from "./countries";

// Price text exactly as each kobo.com store rendered it (one book per store,
// captured 2026-11-28 from the store pages with the same selectors the
// extension uses). Kobo uses non-breaking spaces ( ) in many of them.
// [store, text as shown on kobo.com, expected local amount in minor units]
const koboPrices: [string, string, number][] = [
  ["ww", "$15.19", 1519],
  ["us", "$12.99", 1299],
  ["ca", "$17.99", 1799],
  ["in", "₹601.08", 60108],
  ["za", "R 224,24", 22424],
  ["au", "$6.99", 699],
  ["hk", "$24.43", 2443],
  ["jp", "1,222 円", 122200],
  ["my", "RM 74.99", 7499],
  ["nz", "$6.99", 699],
  ["ph", "PHP350.66", 35066],
  ["ph", "PHP1,290.79", 129079], // from a book reported by the maintainer
  ["sg", "S$ 18.08", 1808],
  ["tw", "NT$385", 38500],
  ["th", "$15.19", 1519],
  ["at", "6,99 €", 699],
  ["be", "3,99 €", 399],
  ["cy", "3,99 €", 399],
  ["cz", "290,00 Kč", 29000],
  ["dk", "77,00 kr.", 7700],
  ["ee", "9,47 €", 947],
  ["fi", "16,75 €", 1675],
  ["fr", "15,99 €", 1599],
  ["de", "4,99 €", 499],
  ["gr", "8,89 €", 889],
  ["ie", "0,99 €", 99],
  ["it", "9,99 €", 999],
  ["lt", "4,99 €", 499],
  ["lu", "8,49 €", 849],
  ["mt", "6,99 €", 699],
  ["nl", "15,99 €", 1599],
  ["no", "129,00kr", 12900],
  ["pl", "29,99 zł", 2999],
  ["pt", "13,99 €", 1399],
  ["ro", "61,68 lei", 6168],
  ["sk", "14,37 €", 1437],
  ["si", "5,99 €", 599],
  ["es", "1,89 €", 189],
  ["se", "151,43 kr", 15143],
  ["ch", "CHF 12.00", 1200],
  ["tr", "9,75 TL", 975],
  ["gb", "£0.99", 99],
  ["ar", "$10.99", 1099],
  ["br", "R$ 1,99", 199],
  ["cl", "$14.229", 1422900],
  ["co", "$34,900", 3490000],
  ["mx", "$39.00", 3900],
  ["pe", "S/22.07", 2207],
];

describe("convertPrice with prices as kobo.com shows them", () => {
  // with a rate of 1 the result is the local amount, so this checks parsing alone
  it.each(koboPrices)("%s: %j", (_store, text, minorUnits) => {
    expect(convertPrice(text, 1).intValue).toBe(minorUnits);
  });

  it("covers every store we query", () => {
    const covered = new Set(koboPrices.map(([store]) => store));
    expect(COUNTRIES.filter((c) => !covered.has(c.countryCode))).toEqual([]);
  });
});

describe("convertPrice conversion", () => {
  it("divides by the rate and formats as USD", () => {
    expect(convertPrice("PHP1,290.79", 58)).toEqual({
      intValue: 2226,
      formatted: "$22.26",
    });
    expect(convertPrice("29,99 zł", 4)).toEqual({
      intValue: 750,
      formatted: "$7.50",
    });
  });

  it("rounds to the cent", () => {
    expect(convertPrice("£14.59", 0.75).formatted).toBe("$19.45");
  });

  it("rounds an exact half cent up, though floats put it just below", () => {
    // 9605 / 1.36 = 7062.5
    expect(convertPrice("96.05 €", 1.36).intValue).toBe(7063);
  });

  it("uses every decimal of the rate", () => {
    // 7780 / 0.931234567 = 8354.501
    expect(convertPrice("77,80 €", 0.931234567).intValue).toBe(8355);
  });

  it("formats big amounts with thousands commas", () => {
    expect(convertPrice("PHP1,290,000.00", 1).formatted).toBe("$1,290,000.00");
  });
});

// Formats the real stores haven't shown in the sample but could: big amounts,
// each country's thousands separators, other symbols.
const otherFormats: [string, string, number][] = [
  ["$ with a thousands comma", "$1,234.56", 123456],
  ["€ with a thousands dot", "1.234,56\u00a0€", 123456],
  ["Kč with a space for thousands", "1\u00a0290,00\u00a0Kč", 129000],
  ["kr. with dot thousands", "kr. 1.234,00", 123400],
  ["Indian grouping", "₹1,29,900.00", 12990000],
  ["R with a space for thousands", "R 1\u00a0299,99", 129999],
  ["no decimals, thousands comma", "¥12,345", 1234500],
  ["no decimals, thousands dot", "$1.234.567", 123456700],
  ["one decimal digit", "$1.5", 150],
  ["Swiss apostrophe", "CHF 1'234.50", 123450],
  ["a trailing symbol", "129,00kr", 12900],
  ["a leading code", "PHP350.66", 35066],
  ["a leading code and a trailing symbol", "PHP1000,00$", 100000],
  ["zero", "0,00\u00a0zł", 0],
];

describe("convertPrice number formats", () => {
  it.each(otherFormats)("%s: %j", (_what, text, minorUnits) => {
    expect(convertPrice(text, 1).intValue).toBe(minorUnits);
  });

  it.each([["Free"], [""], ["kr."], ["n/a"]])(
    "says it can't read %j",
    (text) => {
      expect(() => convertPrice(text, 1)).toThrow("Couldn't read the price");
    },
  );
});
