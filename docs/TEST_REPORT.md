# Test report

Dates: 5 Dec 2026. Browser: Chrome for Testing 158.

## Verified (files actually produced and probed with ffprobe)
| Test | Where | Result |
|---|---|---|
| Shorts 1080x1920 demo | local sandbox (no GPU) | h264, 30 fps, 16.5 s (took 13 min locally) |
| Overlay (transparent) Shorts | local sandbox | VP9 WebM, alpha_mode=1, corner pixel alpha 0 |
| Quiz 1080x1920 | GitHub Actions cloud | h264, 15.5 s, about 45 s total job |
| Full Lesson 1920x1080 | GitHub Actions cloud | h264, 23.3 s |
| Play Along 1920x1080 | GitHub Actions cloud | h264, 17.8 s |
| Overlay Shorts | GitHub Actions cloud | VP9 WebM, 16.5 s |
| Shorts + uploaded footage + audio | GitHub Actions cloud | h264 + opus audio, 16.5 s (AAC not offered by that Chrome build, app fell back to Opus and said so) |
| Web app on GitHub Pages | live | HTTP 200 |

## Not verified
- Real user footage (only a synthetic test clip), SRT upload through the UI, MIDI upload through the UI file picker (MIDI loaded by the job runner from file/sample).
- Full Lesson export in the local no-GPU sandbox crashed once; it succeeded in the cloud. Cause of the local crash unknown.
- Safari / Firefox.
- Opus-in-MP4 acceptance by YouTube Studio and editors: not tested.
