import type { VNode } from "preact";
import { render } from "preact";
import css from "../../dist/kp.css";

// @property rules are ignored inside a shadow root, so the two the list's
// edge fade uses are put in the document instead (without them the fade just
// switches on and off instead of animating).
const hoistProperties = (styles: string) => {
  const rules = styles.match(/@property[^{]+\{[^}]*\}/g);
  if (!rules) return;

  const style = document.createElement("style");
  style.textContent = rules.join("");
  document.head.appendChild(style);
};

// Renders `app` into a shadow root on the page: kobo.com's CSS can't reach
// the UI, and the UI's CSS (including Tailwind's reset) can't reach kobo.com.
export const mount = (app: VNode) => {
  const host = document.createElement("div");
  // Inherited properties (letter-spacing, text-transform, color, ...) flow from
  // the host into its shadow tree, so the page's own CSS could still restyle
  // the UI. `all: initial` cuts that off; `important` beats the page's rules.
  host.style.setProperty("all", "initial", "important");
  document.body.appendChild(host);

  const root = host.attachShadow({ mode: "open" });

  const style = document.createElement("style");
  style.textContent = css;
  root.appendChild(style);

  const container = document.createElement("div");
  root.appendChild(container);

  hoistProperties(css);
  render(app, container);
};
