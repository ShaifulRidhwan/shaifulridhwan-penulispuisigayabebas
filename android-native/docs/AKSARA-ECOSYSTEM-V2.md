# AKSARA ECOSYSTEM V2 — owner-approved scope
Base: rebuild/aksara-android-native-v1, initial commit 7f00aba6. Keep the PR draft until full Linux CI and physical-device QA.

## Scope and delivery status
- P0: isolated branch, workspace-only Explorer boundary, no added permissions, truthful runtime metrics, regression tests (added, not run).
- P1: initial read-only Explorer and System Monitor accessible from Settings > Tools & Research. Remaining: SAF document tree integration, safe file operations, previews/checksum/archives, Linux process inspector, provider latency, diagnostics and performance. Do not claim these are implemented yet.
- P2: Context V4, semantic/hybrid retrieval, intent routing, adaptive reasoning, provider selection, response recovery, attachments, evidence, developer self-awareness. Preserve session boundaries and default memory OFF.
- P3: Deep Research, explicit task start, bounded parallel retrieval, checkpoint/stop/retry, verified citations, report export. Backend is authoritative; no fabricated sources or fake execution.
- P4: Android share target, quick settings tile, app shortcuts, widget, user-requested notification status, biometric vault, media engine. Version-gate APIs and validate URI grants; never assume FFmpeg is available until probed.
- P5: regression/security/performance, avoid global or permanent polling and excessive storage.
- P6: one Full Alpine ARM64 single APK, 700–900 MB class, verified source SHA, rootfs/ABI/checksum, physical device QA. Legacy targetSdk28 preview remains a sideload experiment; no production/Play Store claim.

## Non-negotiable
Novel & Perpustakaan untouched; Today fixed 5 cards/no signals/no scroll; official wallpaper and Liquid Glass; no new Nexus, no Agentic or wake-word experiment, no second Linux runtime, no root; no merge before owner approval.

## Initial manual checks
Open Settings > Tools & Research > Explorer: empty/noninstalled state, directory navigation, symlink omission, back and refresh; no network transfer. System Monitor: real OS RAM, filesystem capacity, process heap/CPU, thermal, battery, transport; sampling stops when panel is removed or Activity is not resumed. No whole-phone CPU or Linux guest PID claim. The Explorer initial implementation is read-only; concurrent guest mutation and SAF write design require additional testing before enabling any mutations.
