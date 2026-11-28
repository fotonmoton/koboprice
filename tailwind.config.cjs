/** Tailwind v3.4 config for the Kobo Price content script (".cjs" because the
 *  project is "type": "module"). All design tokens live here: colours (bg-kp-night),
 *  radii (rounded-kp-row), shadows, easing (ease-kp) and animations (animate-kp-pop).
 *  The classes the components use are in src/kp.css. */

// 4px spacing unit in PX (default Tailwind is rem, which would follow kobo.com's <html> font-size).
// p-3 = 12px, size-9 = 36px, gap-2.5 = 10px.
const spacing = { px: "1px" };
for (let i = 0; i <= 96; i += 0.5) spacing[i] = `${i * 4}px`;

module.exports = {
  content: ["./src/**/*.{ts,tsx}"],
  // `hover:` utilities only apply on hover-capable devices (not on touch screens, where a tap would leave them stuck)
  future: { hoverOnlyWhenSupported: true },
  theme: {
    spacing,
    extend: {
      // the system font only: nothing is bundled
      fontFamily: { sans: ["system-ui", "sans-serif"] },
      colors: {
        kp: {
          ink: "#0b0b0c",
          night: "#141416", // panel surface
          pill: "#1c1c1f", // collapsed trigger surface
          raised: "#232326", // best row, chips, icon buttons
          line: "#33333a", // borders, progress track
          soft: "#f4f4f6", // country names
          body: "#c4c4cc", // paragraphs of the help sheet
          muted: "#a4a4ac", // chip codes
          faint: "#6f6f78", // local price, row arrows
          red: "#e8231a", // chip fill, loading ring, error
          "red-text": "#ff5a4f", // best price/arrow, failed text (on dark)
          "red-tint": "#3a1513", // error circle
          "hover-row": "#212124",
          "hover-best": "#2d2d31",
          lifted: "#2c2c30", // an open store group's row, and the cheapest group's
          "lifted-hover": "#333338",
          "offer-hover": "#26262a", // an offer inside an open group
          "hover-white": "#e6e6e8", // hover of the white Load / Retry buttons
        },
      },
      // concentric: panel 32 = row 20 + padding 12
      borderRadius: { "kp-pill": "22px", "kp-panel": "32px", "kp-row": "20px" },
      boxShadow: {
        "kp-pill": "0 8px 24px #00000066",
        "kp-panel": "0 24px 60px #00000066",
        "kp-more":
          "0 0 0 1px #ffffff14, 0 1px 2px #00000080, 0 6px 14px #00000066",
      },
      transitionTimingFunction: { kp: "cubic-bezier(0.32, 0.72, 0, 1)" },
      keyframes: {
        "kp-bob": {
          "0%, 100%": { transform: "none" },
          "50%": { transform: "translateY(3px)" },
        },
        "kp-pop": {
          from: { opacity: "0", transform: "translateY(8px) scale(0.9)" },
        },
        "kp-swap": { from: { opacity: "0", transform: "translateY(4px)" } },
        // a highlight crossing the progress bar, a third of its width wide
        "kp-sweep": {
          from: { transform: "translateX(-100%)" },
          to: { transform: "translateX(300%)" },
        },
        "kp-fade": { from: { opacity: "0" } },
        "kp-rise": { from: { transform: "translateY(16px) scale(0.96)" } },
        "kp-pulse": { "50%": { opacity: "0.5" } },
      },
      animation: {
        "kp-bob": "kp-bob 700ms cubic-bezier(0.32,0.72,0,1) 900ms 2", // "more" chevron
        "kp-pop": "kp-pop 320ms cubic-bezier(0.32,0.72,0,1)", // button/panel swap
        "kp-swap": "kp-swap 180ms ease-out", // header content swap
        "kp-sweep": "kp-sweep 1.5s cubic-bezier(0.4,0,0.2,1) infinite", // progress bar, while loading
        // newly loaded row: the fade and the rise have their own easing but end together
        "kp-rowin":
          "kp-fade 560ms cubic-bezier(0.4,0,0.2,1), kp-rise 560ms cubic-bezier(0.25,1,0.5,1)",
        "kp-pulse": "kp-pulse 1.4s ease-in-out infinite", // skeleton rows
      },
    },
  },
};
