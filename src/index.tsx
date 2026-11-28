import "./logger";
import type { CSSProperties } from "preact";
import { render } from "preact";
import { useCallback, useEffect, useRef, useState } from "preact/hooks";
import type { Book } from "./book";
import { readBook } from "./book";
import type { StorePrice } from "./bookPriceFor";
import type { LoadState, StoreRow } from "./usePrices";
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

const formatPrice = (price: StorePrice | undefined) => {
  if (!price) return "NOT LOADED";

  switch (price.status) {
    case "loaded":
      return `${price.localPrice} => ${price.usd.formatted}`;
    case "not-found":
      return "NOT FOUND";
    case "failed":
      return price.message;
  }
};

const Price = ({
  row,
  retry,
}: {
  row: StoreRow;
  retry: (countryCode: string) => void;
}) => {
  const { countryCode, countryName, price, url } = row;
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
    <div style={{ display: "flex", alignItems: "center" }}>
      <a
        style={{ ...style, flex: 1, color: "inherit", textDecoration: "none" }}
        href={url}
        target="_blank"
        rel="noopener"
        onMouseEnter={hover}
        onMouseLeave={leave}
      >
        <span style={{ textDecoration: "underline" }}>
          {countryName || countryCode.toUpperCase()}
        </span>
        <p style={{ fontWeight: "bold", marginLeft: "auto" }}>
          {formatPrice(price)}
        </p>
      </a>
      {price?.status === "failed" && (
        <button
          type="button"
          disabled={row.retrying}
          onClick={() => retry(countryCode)}
        >
          {row.retrying ? "..." : "Retry"}
        </button>
      )}
    </div>
  );
};

const InLibrary = () => (
  <div style={{ padding: "10px", textAlign: "center" }}>
    <h2>Already in Library!</h2>
  </div>
);

const Percent = (percent: number) => {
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

  if (percent === 100) return <h2 style={style}>all prices are loaded!</h2>;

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

const Header = (state: LoadState, percent: number, error?: string) => {
  if (state === "error")
    return (
      <h2 style={{ textAlign: "center" }}>Couldn't load prices: {error}</h2>
    );

  if (state === "loading") return Percent(percent);

  if (state === "done")
    return <h2 style={{ textAlign: "center" }}>All prices are loaded!</h2>;

  return (
    <h2 style={{ textAlign: "center" }}>Press "Load prices" to compare</h2>
  );
};

const Load = (state: LoadState, load: () => void) => (
  <button
    disabled={state === "loading"}
    onClick={load}
    type="button"
    style={{ backgroundColor: "#91ff91" }}
  >
    {state === "loading"
      ? "Loading..."
      : state === "error"
        ? "Retry"
        : "Load prices"}
  </button>
);

const App = ({ book }: { book: Book }) => {
  const { rows, progress, state, error, load, retry } = usePrices(book);
  const [expanded, setExpanded] = useState(false);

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
        {Header(state, Math.round(progress * 100), error)}
        {Load(state, load)}
        {rows.map((row) => (
          <Price key={row.countryCode} row={row} retry={retry} />
        ))}
      </div>
    </div>
  );
};

l("starting...");

const book = readBook(document, location.pathname);

if (book) {
  l("book", book);

  const container = document.createElement("div");
  document.body.appendChild(container);
  render(<App book={book} />, container);
} else {
  l("not a book page, nothing to do");
}
