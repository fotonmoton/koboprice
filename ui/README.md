# UI design

Design source material for the Kobo Price UI. Nothing in here is shipped with the extension (excluded from `npm run build-ext` and from lint).

| Path | What |
| --- | --- |
| `koboprice-ui.pen` | Design file, open in [pen.dev](https://pen.dev). Frames: Trigger States, Desktop / Collapsed, Desktop / Open, Desktop / Help, Mobile / Collapsed, Mobile / Open, Mobile / Help, Panel States. |
| `prototype/index.html` | Interactive prototype (plain HTML/CSS/JS). Open it in a browser; the buttons at the top right switch states (error, partial failure, book in library, slow motion). Each country row is an accordion that lists its editions and mediums (ebook, audiobook) with USD and local prices. The "?" button in the panel header opens a help sheet ("Prices differ by country"). |
| `exports/images/` | PNG exports of the frames (`screens/`) and individual pieces (`pieces/`). |
| `exports/html-tailwind/`, `exports/html/` | pen.dev code exports, reference only. |
| `examples/` | Visual inspiration the design was based on. |

Implementation notes for turning this into the extension UI are in [`../handoff/HANDOFF.md`](../handoff/HANDOFF.md).

After changing the design, re-export the frames/pieces into `exports/` and keep the file names, since `HANDOFF.md` refers to them.
