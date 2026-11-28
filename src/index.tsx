import { useSelectedCountries } from "./useCountries";
import "./logger";
import type { CSSProperties } from "preact";
import { render } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import type { BookPrice } from "./bookPriceFor";
import { bookUrl } from "./bookUrl";
import { initCache } from "./cache";
import type { ConvertedPrice } from "./convertPrice";
import type { LoadState } from "./usePrices";
import { usePrices } from "./usePrices";

/*
TODO:
- more durable source for rates
- readme how to use and debug
*/

const isInLibrary = () =>
  // Old layout
  document.querySelectorAll(".read-now").length > 0 ||
  // New layout
  document.querySelectorAll('[data-testid="buypad-readnow"]').length > 0;

const formatPrice = (
  countryPrice: string | undefined,
  convertedPrice: ConvertedPrice | undefined,
  isSelected: boolean,
) => {
  if (!isSelected) return "SKIP";

  if (countryPrice == null) {
    return "NOT LOADED";
  }

  if (convertedPrice) {
    return `${countryPrice} => ${convertedPrice?.formatted}`;
  }

  return "NOT FOUND";
};

type PriceProps = {
  price: BookPrice;
  toggleCountry: () => void;
  isSelected: boolean;
};

const Price = ({ price, toggleCountry, isSelected }: PriceProps) => {
  const { convertedPrice, countryCode, countryName, countryPrice } = price;
  const [isHovered, setHover] = useState(false);

  const hover = useCallback(() => setHover(true), []);
  const leave = useCallback(() => setHover(false), []);

  const style: CSSProperties = {
    display: "flex",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: isHovered ? "#d7d7d7" : "",
    padding: "4px 10px",
  };

  return (
    <label style={style} onMouseEnter={hover} onMouseLeave={leave}>
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => toggleCountry()}
      />
      <a
        style={{ textDecoration: "underline", marginLeft: "8px" }}
        href={bookUrl(countryCode)}
        target="_blank"
        rel="noopener"
      >
        {countryName || countryCode.toUpperCase()}
      </a>
      <p style={{ fontWeight: "bold", marginLeft: "auto" }}>
        {formatPrice(countryPrice, convertedPrice, isSelected)}
      </p>
    </label>
  );
};

const InLibrary = () => (
  <div style={{ padding: "10px", textAlign: "center" }}>
    <h2>Already in Library!</h2>
  </div>
);

const Percent = (percent: string) => {
  const spinner = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    spinner.current?.animate(
      [{ transform: "rotate(0deg)" }, { transform: "rotate(360deg)" }],
      { iterations: Infinity, duration: 1000 },
    );
  }, []);

  const style: CSSProperties = {
    padding: "10px 10px 0 10px",
    textAlign: "center",
  };

  if (Number(percent) === 100)
    return <h2 style={style}>all prices are loaded!</h2>;

  return (
    <h2 style={style}>
      {`${percent}%`}
      <span
        ref={spinner}
        style={{
          width: "16px",
          height: "16px",
          borderRadius: "50%",
          display: "inline-block",
          borderTop: "3px solid black",
          borderRight: "3px solid transparent",
          boxSizing: "border-box",
          marginLeft: "15px",
        }}
      />
    </h2>
  );
};

const Header = (state: LoadState, percentChecked: string) => {
  if (state === "loading") return Percent(percentChecked);

  if (state === "done")
    return <h2 style={{ textAlign: "center" }}>All prices are loaded!</h2>;

  return (
    <h2 style={{ textAlign: "center" }}>
      Select countries or leave as is and press "Load prices"
    </h2>
  );
};

const Load = (state: LoadState, load: () => void) => (
  <button
    disabled={state === "loading"}
    onClick={load}
    type="button"
    style={{ backgroundColor: "#91ff91" }}
  >
    {state === "loading" ? "Loading..." : "Load prices"}
  </button>
);

const App = () => {
  const { isSelected, toggleCountry, selected } = useSelectedCountries();
  const { prices, percentChecked, state, load } = usePrices(selected);
  const [expanded, setExpanded] = useState(false);

  l(selected);

  const toggle = useCallback(() => setExpanded((v) => !v), []);

  if (isInLibrary()) {
    return (
      <div
        style={{
          position: "fixed",
          top: "10px",
          left: "10px",
          zIndex: 99999,
          background: "white",
          border: "1px solid black",
          fontFamily: "sans-serif",
          fontSize: "14px",
        }}
      >
        <InLibrary />
      </div>
    );
  }

  const panelStyle: CSSProperties = {
    position: "fixed",
    bottom: "0",
    left: "0",
    zIndex: 99999,
    background: "white",
    border: "1px solid black",
    fontFamily: "sans-serif",
    fontSize: "14px",
    maxHeight: expanded ? "100vh" : "auto",
    overflowY: expanded ? "auto" : "hidden",
    minWidth: "100%",
  };

  const buttonStyle: CSSProperties = {
    height: "2.25rem",
    background: "white",
    border: "1px solid black",
    // padding: "6px 12px",
    cursor: "pointer",
    fontSize: "14px",
    fontWeight: "bold",
    width: "100%",
  };

  if (!expanded) {
    return (
      <div style={panelStyle}>
        <button type="button" style={buttonStyle} onClick={toggle}>
          PRICES
        </button>
      </div>
    );
  }

  return (
    <div style={panelStyle}>
      <button type="button" style={buttonStyle} onClick={toggle}>
        CLOSE
      </button>
      <div style={{ display: "flex", flexDirection: "column" }}>
        {Header(state, percentChecked)}
        {Load(state, load)}
        {prices.map((price) => (
          <Price
            price={price}
            toggleCountry={() => toggleCountry(price.countryCode)}
            isSelected={isSelected(price.countryCode)}
          />
        ))}
      </div>
    </div>
  );
};

l("starting...");
initCache();

const container = document.createElement("div");
document.body.appendChild(container);
render(<App />, container);
