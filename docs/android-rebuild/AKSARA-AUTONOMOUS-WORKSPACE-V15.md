# Aksara Autonomous Workspace — V7–V15 implementation candidate

## Scope implemented
- V7: validated typed dependency graph (1–32 steps), cycle/missing dependency rejection, dependency-aware scheduling and two independent lightweight steps when resource conditions permit; heavyweight research/media steps are serialized.
- V8: private per-project persistent plans, inputs and step receipts; verified artifact IDs, SHA-256, dependency invalidation, resume by project ID, ZIP delivery and project status. Fresh extracted text attachments can be used by native projects; source input is retained in the private checkpoint for explicit resume.
- V9: existing V6 procedural media retained. Explicit advanced video requests can use installed agent tools. Explicit agent project builds may produce audio, images, video, 3D and other supported deliverables; no claim that dependencies are installed or generation quality is guaranteed.
- V10: explicit software-build intent and /agent run project: route into installed OpenCode build or Hermes; build agent is asked to implement, run local tests and report actual results. Native import validates file structure, not correctness of test claims.
- V11: native CSV, JSON, static HTML, XLSX and editable text-based PPTX serializers; existing PDF/DOCX/Markdown/Python/TXT/MP4 retained. Numeric values are typed, CSV formula-like strings are escaped. Scientific computation can use existing explicit Python or agent projects. Native XLSX/PPTX are basic, not advanced Office layout engines; external Office opening must be tested.
- V12: project RESEARCH operation reuses existing DeepResearchEngine's three evidence angles and synthesis, preserves source metadata and marks insufficient evidence partial; no claim that sources independently establish each factual statement.
- V13: explicit /agent run team: invokes Hermes planning, OpenCode building, Hermes local review and one optional scoped OpenCode repair with re-review. Both installed agents required. The reviewer opinion is included in the delivered bundle, not independent proof.
- V14: persisted native project receipts, cancellation, explicit resume and partial results. Up to two hours of foreground project work subject to device/OS constraints. No automatic restart after process death; no automatic replay of agent builds. Agent working folders stay in Kali, but native DAG resume does not resume arbitrary agent workspaces.
- V15: typed plan → execution → artifact validation → bounded repair/retry → delivery. Native invalid exports can be retried once, team review can request one repair. Verification is structural/evidence-based, not a guarantee of semantic correctness.

## Commands
- /agent buat PDF dan PPTX tentang neuron
- /agent kaji relativiti dan hasilkan PDF serta PPTX
- /agent buat Excel tentang inventori
- /agent project: analisis data lampiran ini, buat Excel dan laporan PDF
- /agent bina aplikasi kalkulator saintifik dan uji semua fungsi
- /agent run project: bina projek HTML CSS JavaScript dengan ujian
- /agent run team: bina kalkulator Python dan uji
- /agent buat video animasi neuron 3D dengan audio
- /agent run media: hasilkan video 10 saat dengan narasi
- /agent projects
- /agent projectresume: UUID
- /agent capabilities
- /agent status

## Safety, durability and constraints
The user's explicit /agent build/media intent authorizes installed agents to attempt the requested work within their own configured permission policy. No model classification can authorize an arbitrary shell action. PRoot is not a security sandbox; permissions, resource/thermal/storage guards and Stop remain. Native text projects send their requested data to the existing gateway; the private checkpoint can contain user-provided extracted text. Binary/media attachments and remote file receipts are not automatically transferred to project agents. Native project bundles contain artifacts and manifest, not raw checkpoint input. ZIP output is a packaging choice for multiple deliverables. Agent export only imports supported non-hidden files under deliverables, rejects symlinks, checks file size/structure, records SHA-256 and does not execute imported files. Filename screening is not a guarantee that file contents contain no secrets. Review bundles before sharing. Dependency and artifact caps are engineering limits, not unlimited execution.

## Not implemented / not verified
Full capability-aware provider benchmarking, automatic dependency installation, autonomous Studio image pipeline integration, dynamic skill registration, cross-project knowledge graphs, learning from project failures, native unrestricted 3D/audio generation, persistent OS-level multi-project background queue and automatic agent resume are not delivered here. Existing modules remain unchanged. Native project scheduler uses a single foreground request with bounded parallel subtasks. Android Gradle, device runtime, PRoot, actual agent CLI/provider behavior, Office compatibility, attachment privacy/size, Stop/resume, long foreground runs and resource behavior need verification. Source-level regression tests added; no Android build claimed. Adaptive Orbit, Novel, Perpustakaan and existing layout remain unchanged.
