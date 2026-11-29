// @vitest-environment happy-dom
import { render } from "preact";
import { act } from "preact/test-utils";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PricedOffer } from "../bookPriceFor";
import type { StoreRow } from "../usePrices";
import { bestRow } from "../usePrices";
import { doneLabel, PricePanel } from "./PricePanel";

const usd = (cents: number) => ({
  intValue: cents,
  formatted: `$${(cents / 100).toFixed(2)}`,
});

const offer = (
  id: string,
  cents: number,
  format: "ebook" | "audiobook" = "ebook",
): PricedOffer => ({
  slug: id,
  format,
  label: `Edition ${id}`,
  price: `${cents / 100} zł`,
  url: `https://example.test/${id}`,
  usd: usd(cents),
});

// A looked-up store. Its offers make it a group in the list when it has
// several; they come cheapest first, the book's own medium first.
const store = (
  countryCode: string,
  cents: number,
  offers: PricedOffer[] = [],
): StoreRow => ({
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
    offers,
    missingPages: [],
  },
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

const show = (
  state: "idle" | "loading" | "done" | "error",
  rows: StoreRow[],
  help: {
    helping?: boolean;
    onHelp?: () => void;
    onHelpClose?: () => void;
  } = {},
) =>
  act(() => {
    render(
      <PricePanel
        state={state}
        progress={0.5}
        rows={rows}
        best={bestRow(rows)}
        onLoad={() => {}}
        onRetry={() => {}}
        onClose={() => {}}
        helping={help.helping ?? false}
        onHelp={help.onHelp ?? (() => {})}
        onHelpClose={help.onHelpClose ?? (() => {})}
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

describe("PricePanel groups", () => {
  it("shows a store with one price (or no offers listed) as a plain link", async () => {
    await show("done", [store("pl", 700), store("de", 800, [offer("a", 800)])]);

    expect(triggers()).toHaveLength(0);
    expect(host.querySelectorAll("a.kp-row")).toHaveLength(2);
  });

  it("shows a store with several offers as a group with its cheapest price", async () => {
    await show("done", [
      store("pl", 700, [offer("b", 700), offer("a", 900), offer("c", 1200)]),
    ]);

    const [trigger] = triggers();
    expect(trigger.textContent).toContain("3 prices");
    expect(trigger.textContent).toContain("$7.00");
    expect(host.querySelectorAll(".kp-offer")).toHaveLength(3);
  });

  it("opens the cheapest store's group first, and marks its cheapest offer", async () => {
    await show("done", [
      store("pl", 700, [offer("b", 700), offer("a", 900)]),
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
      store("pl", 700, [offer("b", 700), offer("a", 900)]),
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

describe("PricePanel progress bar", () => {
  const bar = () => host.querySelector(".kp-progress");

  it("is replaced by the done pill once everything is loaded", async () => {
    await show("done", [store("pl", 700)]);

    expect(bar()).toBeNull();
    expect(host.querySelector(".kp-done")?.getAttribute("role")).toBe("status");
  });

  it("is a progress bar with the share that is done", async () => {
    await show("loading", []);

    expect(bar()?.getAttribute("role")).toBe("progressbar");
    expect(bar()?.getAttribute("aria-valuenow")).toBe("50");
  });
});

describe("PricePanel offers", () => {
  const mixed = store("pl", 700, [
    offer("book-1", 700),
    offer("book-2", 900),
    offer("audio-1", 500, "audiobook"),
  ]);

  it("names each offer by its edition and its medium, with both prices", async () => {
    await show("done", [mixed]);

    const links = [...host.querySelectorAll<HTMLAnchorElement>(".kp-offer")];
    expect(links.map((a) => a.textContent)).toEqual([
      "Edition book-1Ebook$7.007 zł",
      "Edition book-2Ebook$9.009 zł",
      "Edition audio-1Audiobook$5.005 zł",
    ]);
  });

  it("counts the offers of both mediums", async () => {
    await show("done", [mixed]);

    expect(triggers()[0].textContent).toContain("3 prices");
  });

  it("marks the book's own medium's cheapest offer, even when the other medium is cheaper", async () => {
    await show("done", [mixed]);

    const marked = [...host.querySelectorAll(".kp-offer[data-best]")];
    expect(marked.map((a) => a.getAttribute("href"))).toEqual([
      "https://example.test/book-1",
    ]);
  });

  it("describes an offer to a screen reader by store, edition, medium and price", async () => {
    await show("done", [mixed]);

    const [, , audiobook] = [...host.querySelectorAll(".kp-offer")];
    expect(audiobook.getAttribute("aria-label")).toBe(
      "PL, Edition audio-1, Audiobook, $5.00, open store in a new tab",
    );
  });

  it("keeps a store with one offer a plain row", async () => {
    await show("done", [store("de", 800, [offer("only", 800)])]);

    expect(triggers()).toHaveLength(0);
    expect(host.querySelectorAll("a.kp-row")).toHaveLength(1);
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

describe("PricePanel help", () => {
  const helpButton = () =>
    host.querySelector<HTMLButtonElement>('[aria-label="How this works"]');
  const sheet = () => host.querySelector(".kp-help");

  it("has a help button in every state", async () => {
    for (const state of ["idle", "loading", "done", "error"] as const) {
      await show(state, []);
      expect(helpButton(), state).not.toBeNull();
    }
  });

  it("opens the help from the button, and closes it with Got it", async () => {
    const onHelp = vi.fn();
    const onHelpClose = vi.fn();
    await show("idle", [], { onHelp, onHelpClose });

    await act(() => helpButton()?.click());
    expect(onHelp).toHaveBeenCalledOnce();

    await act(() =>
      host.querySelector<HTMLButtonElement>(".kp-help-ok")?.click(),
    );
    expect(onHelpClose).toHaveBeenCalledOnce();
  });

  it("shows the sheet while helping, and blocks what is behind it", async () => {
    await show("idle", [], { helping: false });
    expect(sheet()?.hasAttribute("data-open")).toBe(false);
    expect(host.querySelector(".kp-panel-body")?.hasAttribute("inert")).toBe(
      false,
    );

    await show("idle", [], { helping: true });
    expect(sheet()?.hasAttribute("data-open")).toBe(true);
    expect(host.querySelector(".kp-panel-body")?.hasAttribute("inert")).toBe(
      true,
    );
  });

  it("moves focus into the sheet when it opens, and back to the button when it closes", async () => {
    await show("idle", [], { helping: true });
    expect(document.activeElement?.className).toContain("kp-help-ok");

    await show("idle", [], { helping: false });
    expect(document.activeElement).toBe(helpButton());
  });
});

describe("doneLabel", () => {
  const failed = (countryCode: string): StoreRow => ({
    ...waiting(countryCode),
    price: { status: "failed", kind: "timeout", message: "Timed out" },
  });
  const notFound = (countryCode: string): StoreRow => ({
    ...waiting(countryCode),
    price: { status: "not-found", url: "https://example.test/x" },
  });

  it("counts the countries with a price", () => {
    expect(
      doneLabel([store("pl", 700), store("de", 800), notFound("us")]),
    ).toBe("Done · 2 countries");
  });

  it("says country for one", () => {
    expect(doneLabel([store("pl", 700), notFound("us")])).toBe(
      "Done · 1 country",
    );
  });

  it("names the failures instead, so their Retry is looked for", () => {
    expect(doneLabel([store("pl", 700), failed("de"), failed("us")])).toBe(
      "Done · 2 failed",
    );
  });

  it("says so when no country has a price", () => {
    expect(doneLabel([notFound("pl"), notFound("de")])).toBe(
      "Done · no prices found",
    );
  });
});
