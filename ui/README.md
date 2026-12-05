# UI design

Design source material for the Kobo Price UI. Nothing in here is shipped with the extension (excluded from `npm run build-ext` and from lint).

| Path | What |
| --- | --- |
| `koboprice-ui.fig` | Current design file, made in OpenPencil. Frames: Trigger States, Panel States, Components, and Desktop / Mobile versions of Collapsed, Open, Help and Settings. The Components frame holds the shared parts: Store Switch, Store Line, Store Accordion, Offer Line, Action Button, Small Button and Icon Button. |
| `exports/images/` | PNG exports of the frames (`screens/`) and individual pieces (`pieces/`). |
| `examples/` | Visual inspiration the design was based on. |

After changing the design, re-export the frames and pieces into `exports/`.
