import currency from "currency.js";

export type ConvertedPrice = {
  intValue: number;
  formatted: string;
};

export const convertPrice = async (
  price: string,
  curr: string,
  rate: number,
): Promise<ConvertedPrice> => {
  l("rate for", curr, "is", rate);

  let useVedic = false;

  switch (curr) {
    case "inr":
    case "php": {
      useVedic = true;
      break;
    }
    case "jpy": {
      break;
    }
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
    case "cop":
    case "twd":
    case "mxn": {
      break;
    }
    default:
      price = price.replace(/[^\d,.-]/, "").replace(",", ".");
  }

  const convertedPrice = currency(price, { useVedic }).divide(rate);

  l("converted price for", curr, convertedPrice);

  return {
    intValue: convertedPrice.intValue,
    formatted: convertedPrice.format(),
  };
};
