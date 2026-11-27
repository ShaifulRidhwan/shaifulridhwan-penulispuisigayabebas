# Aksara Autonomous Core V5 — Android
One native entrypoint, no changes to Novel/Perpustakaan or provider configuration.

## Commands
- Buat video promosi Aksara AI 20 saat 1080p (local fixed template)
- Buat PDF tentang Aksara AI
- /autonomous docx: Ringkasan seni bina Aksara
- /autonomous report: Rancangan ujian Android
- /autonomous code: Python script to parse a CSV file (source only; never executed)
- /autonomous auto: Buat dokumen PDF mengenai Aksara
- /autonomous hermes: <task> (permission notice, no execution)
- /autonomous run hermes: <task> (explicit opt-in, existing configured Hermes CLI)
- /autonomous run opencode: <task> (explicit opt-in, OpenCode plan agent, no auto approval)
- /autonomous status
- /autonomous resume: <job UUID> (rerender video or export staged text, never rerun provider or agent)

## Boundaries
One job at a time, foreground service, bounded timeout and output. Native app selects a fixed artifact renderer; model output is never a shell command. PRoot is not a security sandbox. The explicitly approved agent CLI uses its existing permission/configuration and provider; may access Kali. No automatic execution of external agents based on model classification. Output from agent is text only, not arbitrary generated files. Generated Python is not executed or syntax-verified. PDF and DOCX are simple text documents, not rich layout. Video is silent fixed branding, not arbitrary video or generated animation. Status journal and staged export content are private app data; stage removed after successful export. Process-death recovery is user-initiated, not automatic. Force stop cancels Android service; app task dismissal and low-memory behavior require real-device tests.

## Acceptance before merge
1. Android Gradle compile and unit tests for intent/plan boundaries.
2. Real ARM64 Kali: verify 5s/20s MP4 metadata and Play/Save/Share; verify cancellation from chat and notification.
3. PDF opens, DOCX opens, Markdown and Python saved as appropriate types.
4. Hermes/OpenCode with configured providers: explicit permission notice, one-shot run, timeout, no raw stderr displayed, no agent execution on model plan.
5. Process death during video and staged export, then status/resume. No repeated remote requests. Verify existing chat and library unaffected.

## Natural language entrypoints (slash commands remain optional)
- Aksara, buat video pasal Aksara AI 20 saat
- Boleh kau buat PDF tentang Aksara
- Buat dokumen Word tentang Aksara
- Guna Hermes untuk terangkan AI agentic
- Jalankan OpenCode untuk rancang kalkulator
- Buat PDF tentang Aksara guna Hermes
- Buatkan fail mengenai seni bina Aksara (typed model classification)
- Semak status Autonomous
- Sambung tugasan autonomous <UUID>
Named direct execution requests are explicit user authorization, not model authorization. Agent output remains text, never a generated video or arbitrary imported file. Questions, negations and requests to only explain do not execute agents.
