# FairJD Hub — Open Agentic Web Employer Standards Node

Live Agentic Website: **https://hxrhsq.github.io/fairjd-hub/**  
Network URL: **https://hxrhsq.github.io/fairjd-hub/fairjd_hub**  
Companion Candidate Blind Vault: **https://hxrhsq.github.io/ResumeLens/** (`https://github.com/hxrhsq/ResumeLens`)

Built to the **Worldwide Agentic Web MVP Specification (Profile 0.3)** for the **Cognizant Open Agentic Web Challenge**.

## Capabilities & Architecture
- **2-Agent In-Browser Neuro SAN Network** (`fairjd_coordinator` + `fairjd_registrar`, default model `alibaba/qwen3.8-flash` via Mozilla Otari BYOK or OpenRouter/OpenAI-compatible providers).
- **Zero-Key Deterministic Job Requirement Normalizer**: Decomposes raw JDs (*HR Specialist*, *Business Data Analyst*, *AI Product Engineer*) into **Must-Have** vs. **Nice-to-Have** criteria, converts vague buzzwords into verifiable rubric anchors, and strips non-competency barriers (*"985/Ivy preferred"*, chronological age ceilings, employer brand halos, blanket career-gap bans) to **`0%` capability weight**.
- **Public Read-Only ActionBridge (`bridge/action-bridge.html`)**: Shares `get_hub_state` and `audit_raw_jd` with every Open Agentic Website (`callerOrigins: ["*"]`).
- **Confirmed Irreversible Registry Sealing**: `publish_certified_rubric` seals a Web Crypto SHA-256 certificate behind an explicit native confirmation dialog and optimistic `expectedVersion` check.
- **Linked Cross-Origin Peers**: Consults **Agent Customs** (`https://montbaga.github.io/agent-customs/agent_customs`) and **QuorumBus Governance** (`https://marsone507-jpg.github.io/quorumbus/quorum_bus`) after explicit visitor Consent Cards (`<140`-char preview; **Always allow** covers that host until reload). Your messages and tool results go to the LLM provider you configure; delete any saved local setup and close the tab after testing on shared machines.

## Local Run & Conformance Verification
```bash
node --test "tests/*.test.mjs"
# With cognizant-ai-labs/agentic-web cloned alongside:
node ../agentic-web/skills/agentify-website/scripts/serve_site.mjs . --port 8081 --open-as localhost
node ../agentic-web/conformance/check_site.mjs http://localhost:8081/ --local-site --scripted-only
```

License: MIT
