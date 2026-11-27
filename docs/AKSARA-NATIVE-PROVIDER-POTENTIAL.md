# AKSARA Native Provider Potential · Master upgrade implementation

This is a gateway upgrade, not proof of deployment or API access. Existing model pins, free-only OpenRouter routing, context consent, media privacy, and provider quota handling remain. No new secret is required for the implemented features. Provider-specific capability documentation: https://console.groq.com/docs/tool-use/overview , https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/ , https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3-5-lightning-30b-a3b-infer , https://openrouter.ai/openrouter/free , https://ai.google.dev/gemini-api/docs/code-execution .

| Phase | Implementation | Limits |
|---|---|---|
| P0 | Health returns providerPotential with sanitized configured features | Not a live inference test |
| P1 | Metadata discovery for Gemini/Groq/NVIDIA on manual refresh; existing OpenRouter free catalog enriched | Cloudflare chat model stays pinned; no automatic model migration |
| P2 | High chat request; alternate Gemini retains high, Groq high, Workers high 4400 REST cap, NVIDIA documented reasoning_budget, OpenRouter high | Budget is bounded by serverless deadline; model acceptance unverified |
| P3 | Explicit bounded calculator function loop for Gemini, Groq, Workers and OpenRouter | One validated tool call, no arbitrary shell/files/network; NVIDIA current endpoint does not document function-call input |
| P4 | Native HTTPS read/crawl, Tavily/Brave, explicitly enabled Google grounding fallback, evidence attribution | Static public HTTPS, max four pages; no JS browser or authenticated pages |
| P5 | Native arithmetic parser, Gemini sandbox and eligible Groq code interpreter | No arbitrary Netlify shell; no execution claim without metadata |
| P6 | Existing Gemini attachments remain; no new external media sharing | Multimodal fallback not implemented |
| P7 | Existing Gemini embeddings; optional Cloudflare public snippet rerank | No private memory sent to reranker; no NVIDIA embedding fallback |
| P8 | Existing selected context consent retained; JSON format validation | Existing history caps remain; no automatic huge context |
| P9 | Shared evidence and model-specific tools, function eligibility | No automated replacement with unknown/paid model |
| P10 | Research time reserve, existing cooldowns preserved | Live timeout behavior requires deployment tests |
| P11 | Mock regression coverage and explicit owner-run live benchmark | Not run merely by committing code |
| P12 | Companion Android integration required for new display labels | No changes to literary screens or memory settings |

Google Search fallback is enabled only by AKSARA_GOOGLE_SEARCH_GROUNDING=true and sends only a bounded public query. Tavily and Brave still require their key and explicit enable flag. Keep AKSARA_OPENROUTER_PAID_SEARCH_ENABLED=false unless the owner deliberately enables paid search. Other providers' free quotas are provider-controlled; environment variables cannot bypass them.

Run existing CI: npm run test:aksara-platform. Live owner test after Netlify deploy: set AKSARA_NATIVE_BENCHMARK_URL to the actual HTTPS native-chat function endpoint, then node scripts/aksara-native-provider-potential-live.cjs --confirm-quota --provider=gemini (optionally --tools). Without --provider, tests all five, up to 10 basic requests, or up to 21 with --tools. Do not run against production without owner quota confirmation.
