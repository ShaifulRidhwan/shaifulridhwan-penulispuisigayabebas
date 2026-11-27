# AKSARA Native Provider Potential · Master upgrade implementation

This is a gateway upgrade, not proof of deployment or API access. Existing model pins, free-only OpenRouter routing, context consent, media privacy, and provider quota handling remain. No new secret is required for the implemented features. Provider-specific capability documentation: https://console.groq.com/docs/tool-use/overview , https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/ , https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3-5-lightning-30b-a3b-infer , https://openrouter.ai/openrouter/free , https://ai.google.dev/gemini-api/docs/code-execution .

| Phase | Implementation | Limits |
|---|---|---|
| P0 | Health returns providerPotential with sanitized configured features | Not a live inference test |
| P1 | Metadata discovery for Gemini/Groq/NVIDIA on manual refresh; existing OpenRouter free catalog enriched | Cloudflare chat model stays pinned; no automatic model migration |
| P2 | High chat request; alternate Gemini retains high, Groq high, Workers high 4400 REST cap, NVIDIA documented reasoning_budget or extended model high effort, OpenRouter high | Budget is bounded by serverless deadline; model acceptance unverified |
| P3 | Explicit bounded calculator function loop for Gemini, Groq, Workers, OpenRouter and opt-in NVIDIA Super VL; NVIDIA Lightning can consume gateway-calculated output | One validated tool call, no arbitrary shell/files/network; NVIDIA Lightning endpoint does not document function-call input; shared gateway calculation is not native NVIDIA function calling |
| P4 | Native HTTPS read/crawl, Tavily/Brave, explicitly enabled Google grounding fallback, evidence attribution | Static public HTTPS, max four pages; no JS browser or authenticated pages |
| P5 | Native arithmetic parser, Gemini sandbox and eligible Groq code interpreter | No arbitrary Netlify shell; no execution claim without metadata |
| P6 | Gemini stays primary; explicit per-turn image fallback to OpenRouter free or NVIDIA Super VL when separately enabled | PDF, video, audio and large-file receipts remain Gemini-only; no automatic attachment sharing |
| P7 | Existing Gemini embeddings; optional Cloudflare public snippet rerank and NVIDIA embedding retrieval fallback | Public research snippets only; no private memory sent to new providers |
| P8 | Existing selected context consent retained; JSON format validation | Existing history caps remain; no automatic huge context |
| P9 | Shared evidence and model-specific tools, function eligibility | No automated replacement with unknown/paid model |
| P10 | Research time reserve, existing cooldowns preserved | Live timeout behavior requires deployment tests |
| P11 | Mock regression coverage and explicit owner-run live benchmark | Not run merely by committing code |
| P12 | Companion Android PR adds capability details, model counts and Native Bridge diagnostic report | No changes to literary screens or memory settings; device layout unverified |

Google Search fallback is enabled only by AKSARA_GOOGLE_SEARCH_GROUNDING=true and sends only a bounded public query. Tavily and Brave still require their key and explicit enable flag. Keep AKSARA_OPENROUTER_PAID_SEARCH_ENABLED=false unless the owner deliberately enables paid search. Other providers' free quotas are provider-controlled; environment variables cannot bypass them.

Run existing CI: npm run test:aksara-platform. Live owner test after Netlify deploy: set AKSARA_NATIVE_BENCHMARK_URL to the actual HTTPS native-chat function endpoint, then node scripts/aksara-native-provider-potential-live.cjs --confirm-quota --provider=gemini (optionally --tools). Without --provider, tests all five, up to 10 basic requests, or up to 21 with --tools. Do not run against production without owner quota confirmation.

## Extended provider configuration

Existing text routing requires no additional variable. Optional switches, only after confirming the corresponding model/endpoint is covered by the account's quota:

- `AKSARA_NVIDIA_EXTENDED_FREE_CONFIRMED=true` selects the allowlisted `nvidia/nemotron-3.5-super-vl-120b-a12b` for explicit calculator function calls and authorized image fallback. Default OFF. Same NVIDIA API key; ordinary chat remains on Lightning. NVIDIA API schema: https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3_5-super-vl-120b-a12b-infer
- `AKSARA_NVIDIA_EMBEDDINGS_ENABLED=true` enables the documented `nvidia/nemotron-3.5-embed-1b` for public search snippet ranking when the Workers reranker did not return scores. Default OFF. No private semantic memory fallback. API schema: https://docs.api.nvidia.com/nim/reference/nvidia-nemotron-3_5-embed-1b-infer
- `AKSARA_IMAGE_FALLBACK_ENABLED=false` is the owner kill switch; otherwise individual user consent is still required. Attach one to three JPEG/PNG/WebP images and type `izin fallback imej: terangkan imej ini`. This authorizes the listed image and current question to be sent to an available OpenRouter free vision model or enabled NVIDIA Super VL after Gemini fails; history, memory notes, summary and other attachments are withheld. No general text fallback permission is treated as image consent.
- Provider capabilities distinguish configuration from recent successful tool evidence. Verification is per feature in the current warm function instance, expires after 30 minutes, and never asserts reasoning depth or factual accuracy. Manual model discovery is metadata, not inference verification.

Regression and live inference testing deliberately deferred for owner acceptance. Do not interpret implementation as verified availability. No paid search automatically enabled.

## Advanced Settings · Netlify Environment

Android displays the read-only environment list directly on the Advanced Settings screen, above the three technical sections. The Native Gateway health response includes a 48-entry allowlisted catalogue (feature switches, model selections and bounded daily/monthly budgets). Rows indicate explicit, default or invalid configuration, with native/web/agent/Telegram scope and the Function snapshot time. This is not a listing of the Netlify account or every deployment context; Web-specific settings are shown only as seen by this Function. Unknown variables and arbitrary strings are never returned. API keys, tokens, credentials, account/owner IDs, internal URLs and security-sensitive rate thresholds are excluded entirely. Refresh uses the existing provider health flow; no Netlify administrative API or secret is introduced. The Advanced Settings screen scrolls naturally to fit the environment list; technical sections remain at the bottom. Returning from a technical detail restores the list scroll position. The main Settings menu remains fixed. Regression and physical UI verification remain deferred.
