# Aksara Autonomous Master V6

## Execution contract
An explicit /agent prefix is still required. Normal chat cannot enter autonomous execution. The native route retains its existing local/private eligibility checks. Typed artifact planning cannot grant permissions, execute arbitrary generated source, or choose a remote agent. Explicit named agent requests and explicit "guna agent" requests authorize an installed agent using its own configuration; the latter chooses OpenCode for coding or Hermes for other tasks, with an installed alternative selected only before execution. No automatic replay of external agents.

## Video
- Direct local scene recognition: neuron/network signals, solar orbits, sinusoidal waves, particles, projectile, pendulum, perspective cube, Aksara promotion, and bar data supplied as label=value pairs after a colon.
- More complex requests use a validated JSON scene plan, optionally from an explicitly authorized Hermes/OpenCode. CUSTOM supports up to 24 animated circles, rectangles, lines, arrows and text elements with bounded keyframes and colors. Bar data is checked against user-provided pairs; unsupported output is rejected instead of pretending that arbitrary footage was created.
- Real frames rendered with Android Canvas and streamed into Kali PRoot FFmpeg as RGBA at 24fps; H.264 MP4, silent, 5–60 seconds, 720p/1080p, landscape/portrait/square. Dynamic scenes default to 720p; existing Aksara promo defaults to 1080p. No generated script or shell command is executed. Generic photorealistic video, audio, arbitrary 3D, exact physical simulation and agent-created arbitrary files are not supported by this renderer.
- Process cancellation, 240-second render ceiling, 128 MiB artifact limit, bounded bitmap/buffer memory, periodic device resource checks. One retry of classified encoder/pipe failures only; user-authorized resume restores validated scene data rather than repeating an agent request.
- MP4 duration, dimensions and decoded frames are verified before artifact marker. Play/Save/Share retained; preview respects aspect ratio. The private checkpoint stores bounded scene labels/keyframes for resume, not full prompts or credentials.
- Existing PDF/DOCX/Markdown/Python source/TXT exports retained. Python is never executed automatically.

## Acceptance commands
- /agent buat video animasi neuron 10 saat
- /agent hasilkan animasi sistem suria 15 saat 9:16
- /agent buat video kubus 3D 10 saat
- /agent buat video carta bar: A=10, B=20
- /agent buat video diagram aliran air dengan label 10 saat
- /agent guna agent untuk buat skrip Python tentang kalkulator
- /agent buat video animasi neuron 10 saat guna Hermes
- /agent status

## Verification
Source-level regression cases cover parser, consent, scene schema, bounds, chart source, aspect and checkpoint scene round-trip. Host FFmpeg raw RGBA pipe smoke test encoded 120 frames, 5 seconds, H.264. This does not validate the Android Canvas or Kali PRoot path. Android Gradle, actual device render, agent/provider access, timing/resource use and cancellation/resume QA remain required before declaring production readiness. Adaptive Orbit and literary UI untouched.
