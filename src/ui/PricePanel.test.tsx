// @vitest-environment happy-dom
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it } from "vitest";
import type { StoreRow } from "../usePrices";
import type { Offer } from "./PriceGroup";
import { cheapestOffer } from "./PriceGroup";
import { PricePanel } from "./PricePanel";

const usd = (cents: number) => ({
  intValue: cents,
  formatted: `$${(cents / 100).toFixed(2)}`,
});

const offer = (id: string, cents: number): Offer => ({
  id,
  edition: `Edition ${id}`,
  medium: "Ebook",
  url: `https://example.test/${id}`,
  localPrice: `${cents / 100} zł`,
  usd: usd(cents),
});

// a looked-up store; `offers` makes it a group in the list
const store = (
  countryCode: string,
  cents: number,
  offers?: Offer[],
): StoreRow & { offers?: Offer[] } => ({
  countryCode,
  countryName: countryCode.toUpperCase(),
  currencyCode: "usd",
  url: `https://example.test/${countryCode}`,
  retrying: false,
  price: {
    status: "loaded",
    url: `https://example.test/${countryCode}`,
    localPrice: `${cents / 100}`,
    usd: usd(cents),
  },
  offers,
});

const waiting = (countryCode: string): StoreRow => ({
  countryCode,
  countryName: countryCode.toUpperCase(),
  currencyCode: "usd",
  url: `https://example.test/${countryCode}`,
  retrying: false,
});

const host = document.createElement("div");
document.body.appendChild(host);

const show = (state: "loading" | "done", rows: StoreRow[]) =>
  act(() => {
    render(
      <PricePanel
        state={state}
        progress={0.5}
        rows={rows}
        onLoad={() => {}}
        onRetry={() => {}}
        onClose={() => {}}
      />,
      host,
    );
  });

const triggers = () => [
  ...host.querySelectorAll<HTMLButtonElement>(".kp-group-trigger"),
];

afterEach(() => {
  render(null, host);
});

describe("cheapestOffer", () => {
  it("picks the offer with the lowest price", () => {
    expect(cheapestOffer([offer("a", 900), offer("b", 700)]).id).toBe("b");
  });
});

describe("PricePanel groups", () => {
  it("shows a store with one price (or no offers listed) as a plain link", async () => {
    await show("done", [store("pl", 700), store("de", 800, [offer("a", 800)])]);

    expect(triggers()).toHaveLength(0);
    expect(host.querySelectorAll("a.kp-row")).toHaveLength(2);
  });

  it("shows a store with several offers as a group with its cheapest price", async () => {
    await show("done", [
      store("pl", 700, [offer("a", 900), offer("b", 700), offer("c", 1200)]),
    ]);

    const [trigger] = triggers();
    expect(trigger.textContent).toContain("3 prices");
    expect(trigger.textContent).toContain("$7.00");
    expect(host.querySelectorAll(".kp-offer")).toHaveLength(3);
  });

  it("opens the cheapest store's group first, and marks its cheapest offer", async () => {
    await show("done", [
      store("pl", 700, [offer("a", 900), offer("b", 700)]),
      store("de", 800, [offer("c", 800), offer("d", 1000)]),
    ]);

    expect(triggers().map((t) => t.getAttribute("aria-expanded"))).toEqual([
      "true",
      "false",
    ]);

    const best = [...host.querySelectorAll(".kp-offer[data-best]")];
    expect(best).toHaveLength(1);
    expect(best[0].getAttribute("href")).toBe("https://example.test/b");
  });

  it("keeps one group open at a time, and closes an open one when clicked", async () => {
    await show("done", [
      store("pl", 700, [offer("a", 900), offer("b", 700)]),
      store("de", 800, [offer("c", 800), offer("d", 1000)]),
    ]);
    const expanded = () =>
      triggers().map((t) => t.getAttribute("aria-expanded"));

    await act(() => triggers()[1].click());
    expect(expanded()).toEqual(["false", "true"]);

    await act(() => triggers()[1].click());
    expect(expanded()).toEqual(["false", "false"]);
  });
});

describe("PricePanel skeletons", () => {
  const rows = [
    store("pl", 700),
    ...["de", "fr", "it", "es", "nl", "se", "no", "dk"].map(waiting),
  ];

  it("shows up to six placeholders for stores not looked up yet while loading", async () => {
    await show("loading", rows);

    expect(host.querySelectorAll(".kp-skeleton")).toHaveLength(6);
  });

  it("shows only as many as there are stores left", async () => {
    await show("loading", [store("pl", 700), waiting("de"), waiting("fr")]);

    expect(host.querySelectorAll(".kp-skeleton")).toHaveLength(2);
  });

  it("shows none once everything is loaded", async () => {
    await show("done", rows);

    expect(host.querySelectorAll(".kp-skeleton")).toHaveLength(0);
  });
});
