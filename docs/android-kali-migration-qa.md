# Aksara Android — Kali ARM64 migration QA
Independent Aksara preview; Kali Linux is a trademark of OffSec.

## Gate
Only the dedicated Kali workflow can produce the consent-installable QA APK. The ordinary Android workflow does not embed the generated payload manifest. Require the dedicated workflow and the current native tests to pass before distribution. No physical device result is inferred from CI.

## Device acceptance
1. Install the matching QA APK. On the first terminal visit, verify no network transfer before typing setuju.
2. With network disabled, accept setup and verify actionable failure, no activated RootFS and no deletion of prior workspace. Restore network, retry and observe real byte progress.
3. Complete download; verify SHA-256 before unpacking, and DPKG architecture validation before activation. Verify a subsequent cold start without network opens the installed shell.
4. Check distro identity, package inventory, Python/GCC/Clang/Git/FFmpeg/tmux, and ordinary read-only tool version checks. Test user-owned files and File Bridge. Test terminal typing, multiple PTY sessions, orientation and background/foreground.
5. Ask Aksara about distro and package manager before and after installation. Verify stale historical Alpine facts and skills do not override current state. Verify the 30 primary Journey questions and all 10 additional records.
6. Verify the watermark, red/black colors and contrast on device, and unchanged chat, voice, Studio, Today, chess, library and novel behavior.
7. Where a prior rootfs is actually accessible under the same package identity, verify that the original directory and shared workspace survive. The installer preserves an independent bounded copy of regular legacy home files; it does not automatically execute or import them. Symlinks are skipped. Existing preview package/signature isolation may prevent access to another install's app-private data. Export important data using the existing File Bridge before changing package identity.

## Rollback limitations
Failed extraction is discarded without deleting the original rootfs. This is not an in-place downgrade or a general cross-package migration tool. No automatic rollback to Alpine or recovery-export UI is claimed. Keep the old APK and export user files until physical QA passes. Never uninstall the old package merely to test a preview without backup.

## Active-source audit
CI logs residual literal Alpine references separately from known historical/compatibility paths. Old branch workflows remain for reproducibility; do not use those workflows to build Kali. Verify native and backend/voice behavior separately. Public distribution of the Kali logomark/name requires trademark review.
