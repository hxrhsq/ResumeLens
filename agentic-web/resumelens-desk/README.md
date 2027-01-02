# ResumeLens — Open Agentic Web Edition (MVP Profile 0.3)

Live Agentic Website: **https://hxrhsq.github.io/ResumeLens/**  
Network URL: **https://hxrhsq.github.io/ResumeLens/resumelens_desk**  
Companion Employer Standards Peer: **https://hxrhsq.github.io/fairjd-hub/** (`https://github.com/hxrhsq/fairjd-hub`)  
Full Monorepo (8-Tool MCP Server + 3-Tier Benchmark Datasets + `@resumelens/blind-guard` ESM Toolkit): **https://github.com/hxrhsq/ResumeLens**

## Architecture & Spec Conformance
- **3-Agent In-Browser Neuro SAN Network (`resumelens_desk.network.json`)**:
  - `resumelens_coordinator` (`front_man`): Coordinates blind workspace reads (`website_get_workbench_state`), candidate/role preset switches (`website_select_audit_preset`), specialist delegation, and cross-site partner calls.
  - `fairness_auditor`: Runs single-attribute **Counterfactual Pair Consistency (`NIST AI RMF 1.0`)** (`website_run_counterfactual_pair`) and **Verifiable Output-Level AI Hiring Decision Explainer** (`website_explain_ai_decision`).
  - `dossier_sealer`: Owns the irreversible **Web Crypto SHA-256 Blind Capability Dossier** sealer (`website_seal_blind_dossier`) behind an explicit native confirmation dialog and optimistic `expectedVersion` check.
- **Deny-by-Default `sly_data` & Local Token Vault**: Raw candidate names, emails, phone numbers, university tiers, age, and career gaps stay locked in browser memory; models only ever receive blind tokens (`[CANDIDATE_1]`, `[UNIVERSITY_1]`, `[CAREER_GAP_1]`), `allow.to_downstream.sly_data` is `false`, and an active **Egress PII Firewall** blocks any personal identifier in dossier labels.
- **Public Read-Only ActionBridge (`bridge/action-bridge.html`)**: Shares `get_workbench_state` (public 3-tier benchmark metrics) and `run_counterfactual_pair` (stateless counterfactual pair checks) with every Open Agentic Website (`callerOrigins: ["*"]`).
- **Linked Sites & Privacy Note**: Calls **Agent Customs** (`https://montbaga.github.io/agent-customs/agent_customs`), **QuorumBus Governance** (`https://marsone507-jpg.github.io/quorumbus/quorum_bus`), and **FairJD Hub** (`https://hxrhsq.github.io/fairjd-hub/fairjd_hub`). Cross-origin calls open a Consent Card showing the first 140 characters of the request (**Always allow** skips the card for that host until page reload) and run on your chosen BYOK key. Your chat messages and blind-masked tool outputs go to the LLM provider you select; after testing on `localhost`/`127.0.0.1`, delete the saved setup in **⚙ AI model settings** and close the tab.

## Local Run & Conformance Verification
```bash
node --test "tests/*.test.mjs"
# With cognizant-ai-labs/agentic-web cloned alongside:
node ../agentic-web/skills/agentify-website/scripts/serve_site.mjs . --port 8080 --open-as 127.0.0.1
node ../agentic-web/conformance/check_site.mjs http://127.0.0.1:8080/ --local-site --scripted-only
```

License: MIT
