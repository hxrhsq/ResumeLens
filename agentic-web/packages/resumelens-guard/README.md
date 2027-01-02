# `@resumelens/blind-guard`

Zero-dependency browser & Node 22+ ES Module built for the **Open Agentic Web** (`Worldwide Agentic Web MVP Specification Profile 0.3`).

Any Open Agentic Website can drop `resumelens-guard.mjs` into its client-side `site-actions.js` or `bridge/bridge-actions.js` to enforce:

1. **`maskResumeVault(text)`** — Reversible PII & Prestige-Halo Token Vault (`[CANDIDATE_1]`, `[UNIVERSITY_1]`, `[EMPLOYER_HALO_1]`, `[AGE_1]`, `[CAREER_GAP_1]`) keeping raw identity values strictly inside browser-local `sly_data`.
2. **`normalizeJobDescription(jdText)`** — Decomposes raw JDs (*HR Specialist*, *Data Analyst*, *Engineer*) into **Must-Have** vs. **Nice-to-Have** rubrics, converts vague buzzwords into verifiable evidence anchors, and strips non-competency barriers (*"985/Ivy preferred"*, age caps, continuous-employment bans) to **`0%` capability weight**.
3. **`evaluateBlindRubric(resumeText, requirements)`** — Verbatim exact-substring quote-verified blind scoring.
4. **`runCounterfactualPairAudit(resumeText, requirements, attribute)`** — Single-attribute Counterfactual Pair Consistency & `NIST AI RMF 1.0` decision-flip audit.
5. **`explainUnderestimation(resumeText, requirements, externalAiScore, externalComment)`** — 4-factor **Verifiable Output-Level Analysis** audit.
6. **`scanEgressPii(requestText, privateVault)` & `computeSha256Hex(payload)`** — Active cross-origin peer request PII firewall and Web Crypto SHA-256 tamper-evident receipt sealer.
