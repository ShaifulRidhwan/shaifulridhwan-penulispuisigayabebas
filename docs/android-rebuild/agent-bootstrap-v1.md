# Aksara Agent Bootstrap V1

Agentic AI contains OpenCode and Hermes Agent only. Both use Aksara gold. OpenClaw is no longer installed or launched by the stock bootstrap; existing OpenClaw data is intentionally untouched.

## First launch

1. Open Agentic AI and select an agent. A dedicated Kali PTY is created (or an existing live PTY selected). If Kali is absent, complete its existing consent flow first.
2. If Hermes is not installed, type SETUJU in the terminal. A pinned upstream installer is downloaded directly, with retry, prerequisite checks and periodic activity messages. The upstream installer may still clone its source. Dependency caches survive a retry; complete resumption of every upstream stage is not guaranteed.
3. Select NVIDIA NIM in the official model wizard. Keep https://integrate.api.nvidia.com/v1 and choose nvidia/nemotron-3.5-lightning-30b-a3b if available. Use your own key. Other providers are allowed.
4. Optionally consent to a one-request inference test. Only an exact AKSARA_OK response records a successful test. Installation or an active PTY alone is not evidence of working inference.
5. Existing Hermes installations are retained. Run the official model wizard again using the command below when needed.

## Maintenance

- `aksara-agents status`
- `aksara-agents run hermes` or `aksara-agents run opencode`
- `aksara-agents setup hermes`
- `aksara-agents test hermes`
- `aksara-agents doctor`
- `aksara-agents repair hermes` (non-destructive diagnosis or retry for a missing launcher)
- `aksara-agents update hermes` (official updater, consent required)
- `aksara-agents backup hermes` (close sessions first; private archive includes credentials and memory, never share publicly)

The migration replaces only known stock Aksara agent scripts with matching Git blob hashes, not custom guest files, rootfs, workspace or Hermes profile. No background gateway is installed or launched by Aksara. A full app uninstall or clearing storage can still erase the guest; back up separately.

## Device acceptance tests (pending)

- Existing Hermes: launch without reinstall; verify prior personal memory and system-audit skill.
- Fresh Kali: decline installation, reopen and consent; interrupt network and retry; confirm two agents only.
- NVIDIA setup and one-shot inference, failure/timeout and recovery.
- OpenCode direct launch, repeated taps, session restart and six-session limit.
- Compact UI on target phone; inspect golden cards, header alignment and no paging.
- Verify credentials never enter Android logs or source code.
