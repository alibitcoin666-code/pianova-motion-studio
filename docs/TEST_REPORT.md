# Test report (what was and was not verified)

Environment: Linux sandbox, 2 CPU, no GPU, Chrome for Testing 158 (headless).

VERIFIED
- TypeScript compiles; production build succeeds.
- All 4 templates draw correctly in both sizes (still frames inspected; layout fixes made after inspection).
- Browser capability check: WebCodecs, H.264, VP9, AAC encoders available in Chrome 158.
- Export of the demo Short (shorts, 1080x1920): file produced, read back by the app and checked with ffprobe: h264 (High), yuv420p, 1080x1920, 30 fps, 16.5 s, 11.7 MB, no audio track (demo has no audio).
- Speed: 13 min for that 16.5 s Short in this GPU-less sandbox (software rendering). Real PCs are expected to be faster but this was not measured.

NOT VERIFIED
- Full Lesson (1920x1080) export: first attempt crashed the headless page after about 6.5 minutes; cause unknown (probably memory/time in the software-only sandbox). Treat as untested; try a short clip first on your PC.
- Transparent overlay export, export with user footage and audio, SRT import, MIDI upload from a real file via the UI, and Play Along / Quiz video export: not tested end to end.
- Safari/Firefox behaviour.
