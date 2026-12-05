# Architecture decision

| Option | Cost | Verdict |
|---|---|---|
| Remotion server render (CLI) | Free on own machine, heavy on a weak PC | Existing repo pianova-studio can run it in GitHub Actions; optional fallback |
| Remotion Lambda / Cloud Run | Paid cloud + Remotion licence conditions for companies | Not used |
| Remotion web-renderer (client side, WebCodecs) | Free, but emulates only a subset of CSS | Considered; not chosen |
| Custom Canvas 2D renderer + Mediabunny (WebCodecs) in the browser | Free (MPL-2.0 library, no server) | CHOSEN |

Why: it needs no install, no cloud and no money, and the preview and the export use the same draw function (src/render.ts), so what you see is what you get.

Limits (honest): needs desktop Chrome/Edge or another browser with WebCodecs; single-threaded; the tab must stay open; export is slower than real time on weak or GPU-less machines (our software-only test sandbox took about 13 minutes for a 16 s Short; a normal PC with a GPU should be much faster, but that is not measured). If the browser cannot encode H.264 the app falls back to VP9 inside MP4 and says so.

Modules: midi.ts (@tonejs/midi parsing), srt.ts, render.ts (4 templates, mascot, keyboard visualizer), export.ts (encode + read-back verification), main.ts (UI).
