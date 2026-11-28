import currency from "currency.js";

export type ConvertedPrice = {
  intValue: number;
  formatted: string;
};

// Turns the price text as Kobo shows it ("16,79 €") into USD, given how many
// units of that currency make one USD.
export const convertPrice = (
  price: string,
  curr: string,
  rate: number,
): ConvertedPrice => {
  l("rate for", curr, "is", rate);

  switch (curr) {
    case "zar": {
      price = price.replace(",", ".");
      break;
    }
    case "dkk": {
      price = price.replace("kr.", "").replace(",", ".");
      break;
    }
    case "pen": {
      price = price.replace("S/.", "");
      break;
    }
    case "try": {
      price = price.replace(".", "").replace(",", ".");
      break;
    }
    case "clp": {
      price = price.replace(".", "").replace(",", ".");
      break;
    }
    case "inr":
    case "php":
    case "jpy":
    case "cop":
    case "twd":
    case "mxn": {
      break;
    }
    default:
      price = price.replace(/[^\d,.-]/, "").replace(",", ".");
  }

  const convertedPrice = currency(price).divide(rate);

  l("converted price for", curr, convertedPrice);

  return {
    intValue: convertedPrice.intValue,
    formatted: convertedPrice.format(),
  };
};
