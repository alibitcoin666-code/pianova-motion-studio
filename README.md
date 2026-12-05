# PIANOVA Motion Studio — One-Hand Piano Video Creator (by Ali Baghbani)

Live app: https://alibitcoin666-code.github.io/pianova-motion-studio/

ONE HAND. ONE DREAM. A browser app that turns a MIDI exercise (plus optional footage, audio, SRT captions) into branded educational piano videos. Everything runs in the browser. No server, no API keys, no cost.

## Run
```
npm install
npm run dev        # http://localhost:5173
npm run build      # static site in dist/ (host free on GitHub Pages / Netlify / any static host)
npm run sample-midi   # regenerates the sample exercise
npm run test:e2e   # needs CHROME=/path/to/chrome and `npm run preview` running
```
Use desktop Chrome or Edge (WebCodecs H.264 encoding). Keep the tab open while exporting.

## Templates
A Shorts 1080x1920, B Full Lesson 1920x1080, C Play Along, D Quiz (both sizes, 30 fps).
Workflow: Select Template, Upload Video, Upload MIDI, Edit Lesson, Preview, Export.

## Rules baked in
- Notes and fingerings are never invented. MIDI notes come from your file; finger numbers 1-5 are typed by you. Check the table in Piano Visualizer before export.
- Export Center lists only files that were really rendered and read back.
- Mascot is a guide; it is not a replacement for your real hands on the keys.

See docs/ARCHITECTURE.md, docs/FREE_VS_PAID.md, docs/USER_MANUAL_FA.md (Persian), docs/COPYRIGHT_MONETIZATION.md, docs/TEST_REPORT.md.

## Cloud version (no PC load)
1. Web app: GitHub Pages deploys the app on every push (workflow "Deploy app to GitHub Pages").
2. Cloud render: edit a file in `jobs/` (template, format, MIDI, footage), then Actions > "Render video (cloud)" > Run workflow. The MP4 appears as a downloadable artifact. It uses the same exporter as the browser, in Chrome on a GitHub runner. Free for public repos (usage limits apply; software rendering is slow, expect several minutes per 15 s of video).
Local equivalent: `CHROME=/path/to/chrome npm run build && npm run render:cloud -- jobs/quiz-demo.json`.
