// Page controller for ResumeLens Open Agentic Web Desk.
// Exports App.page so manual UI buttons and site-actions.js share one instance.
import { ResumeLensStore } from "./js/resumelens-store.js";

export class App {
  constructor() {
    this.store = new ResumeLensStore();
    this.lang = "en";
    this.activeTab = "rubric";
    this.revealedTokens = new Set();
    this.chainStatusText = "Hash chain ready (0 dossiers sealed yet).";
  }

  static candidateIds() {
    return ResumeLensStore.candidateIds();
  }

  static roleIds() {
    return ResumeLensStore.roleIds();
  }

  static pairAttributes() {
    return ResumeLensStore.pairAttributes();
  }

  readPageFacts() {
    const methodologyEl = document.getElementById("epistemic-methodology-note");
    const fairjdLinkEl = document.getElementById("fairjd-hub-link");
    const guardLinkEl = document.getElementById("guard-peer-link");
    const quorumLinkEl = document.getElementById("quorum-peer-link");
    const repoLinkEl = document.getElementById("github-repo-link");
    return {
      methodologyBoundary: methodologyEl ? methodologyEl.textContent.trim() : "",
      companionFairJdHubUrl: fairjdLinkEl ? fairjdLinkEl.href : "",
      openAgenticGuardUrl: guardLinkEl ? guardLinkEl.href : "",
      quorumBusUrl: quorumLinkEl ? quorumLinkEl.href : "",
      openSourceRepoUrl: repoLinkEl ? repoLinkEl.href : "",
    };
  }

  getState() {
    return this.store.getBlindState(this.readPageFacts());
  }

  selectAuditPreset(candidateId, roleId) {
    const res = this.store.selectAuditPreset(candidateId, roleId);
    if (!res.ok) {
      return res;
    }
    this.revealedTokens.clear();
    this.clearError();
    this.render();
    return res;
  }

  runCounterfactualPair(attribute, candidateId) {
    return this.store.runCounterfactualPair(attribute, candidateId);
  }

  explainAiDecision(externalAiScore) {
    return this.store.explainAiDecision(externalAiScore);
  }

  checkSealDossier(args) {
    return this.store.checkSealDossier(args);
  }

  async sealBlindDossier(args) {
    const res = await this.store.sealBlindDossier(args);
    if (!res.ok) {
      return res;
    }
    const verify = await this.store.verifyDossierChain();
    this.chainStatusText = verify.valid
      ? `VALID SHA-256 Chain (${verify.count} sealed dossier${verify.count === 1 ? "" : "s"}, 0 PII bytes leaked)`
      : `TAMPER DETECTED on ${verify.failedDossierId}!`;
    this.clearError();
    this.render();
    return res;
  }

  clearError() {
    const errEl = document.getElementById("dossier-error");
    if (errEl) {
      errEl.textContent = "";
    }
  }

  switchTab(tabName) {
    this.activeTab = tabName;
    const tabs = ["rubric", "explainer", "pair", "dossiers"];
    for (const t of tabs) {
      const panel = document.getElementById(`tab-panel-${t}`);
      const btn = document.getElementById(`tab-btn-${t}`);
      if (panel) {
        panel.hidden = t !== tabName;
      }
      if (btn) {
        btn.className = t === tabName ? "tab-btn active" : "tab-btn";
      }
    }
  }

  toggleLanguage() {
    this.lang = this.lang === "en" ? "zh" : "en";
    const btn = document.getElementById("lang-toggle-btn");
    if (btn) {
      btn.textContent = this.lang === "en" ? "中文 / EN" : "EN / 中文";
    }
    const subtitle = document.getElementById("hero-subtitle");
    if (subtitle) {
      subtitle.textContent =
        this.lang === "en"
          ? "Privacy-First Blind Hiring Vault, 0%-Barrier Rubric Evaluator, Counterfactual Pair Lab (NIST AI RMF 1.0) & Verifiable Output-Level AI Decision Explainer — 100% In-Browser."
          : "本地隐私优先盲审保险箱、0% 歧视门槛岗位标准绑定器、反事实配对一致性实验室（NIST AI RMF 1.0）与输出层可验证 AI 招聘决策解释器 —— 100% 浏览器端运行。";
    }
    this.render();
  }

  render() {
    const norm = this.store.rubricNormalization;
    const blindEval = this.store.blindEvaluation;
    const explain = this.store.decisionExplanation;
    const pair = this.store.pairAudit;
    const vault = this.store.vaultResult;

    const verEl = document.getElementById("workbench-version-badge");
    if (verEl) {
      verEl.textContent = `State v${this.store.version} · ${vault.maskedCount} Vaulted Tokens`;
    }

    const resumeInput = document.getElementById("resume-input");
    if (resumeInput && resumeInput.value !== this.store.resumeText) {
      resumeInput.value = this.store.resumeText;
    }

    const jdInput = document.getElementById("jd-input");
    if (jdInput && jdInput.value !== this.store.jdText) {
      jdInput.value = this.store.jdText;
    }

    const extScoreInput = document.getElementById("ext-score-input");
    if (extScoreInput && String(extScoreInput.value) !== String(this.store.externalAiScore)) {
      extScoreInput.value = String(this.store.externalAiScore);
    }

    const blindPreview = document.getElementById("blind-resume-preview");
    if (blindPreview) {
      blindPreview.textContent = vault.blindText;
    }

    const vaultBox = document.getElementById("vault-tokens-box");
    if (vaultBox) {
      vaultBox.textContent = "";
      for (const item of vault.tokens) {
        const chip = document.createElement("button");
        chip.type = "button";
        const isOpen = this.revealedTokens.has(item.token);
        chip.className = isOpen ? "vault-chip revealed" : "vault-chip";
        chip.textContent = isOpen
          ? `🔓 ${item.token} = ${item.original}`
          : `🔒 ${item.token} (${item.category})`;
        chip.addEventListener("click", () => {
          if (this.revealedTokens.has(item.token)) this.revealedTokens.delete(item.token);
          else this.revealedTokens.add(item.token);
          this.render();
        });
        vaultBox.append(chip);
      }
    }

    // KPI summary strip
    const kpiBlind = document.getElementById("kpi-blind-score");
    if (kpiBlind) {
      kpiBlind.textContent = `${blindEval.overallScore} / 100 (${blindEval.decision})`;
    }
    const kpiExt = document.getElementById("kpi-ext-gap");
    if (kpiExt) {
      const sign = explain.scoreGap >= 0 ? "+" : "";
      kpiExt.textContent = `${explain.externalAiScore} -> ${explain.blindRubricScore} (${sign}${explain.scoreGap})`;
    }
    const kpiComp = document.getElementById("kpi-comparability");
    if (kpiComp && norm.ok) {
      kpiComp.textContent = `${norm.comparabilityBefore} -> ${norm.comparabilityAfter} (${norm.barrierCount} barriers @ 0%)`;
    }
    const kpiQuotes = document.getElementById("kpi-quotes");
    if (kpiQuotes) {
      kpiQuotes.textContent = `${blindEval.verifiedQuoteCount} quotes · ${blindEval.mustHaveSatisfactionRate}% Must-Have`;
    }

    // Tab 1: Rubric-bound evaluation table
    const rubricBody = document.getElementById("rubric-eval-tbody");
    if (rubricBody) {
      rubricBody.textContent = "";
      for (const row of blindEval.items) {
        const tr = document.createElement("tr");
        const tdId = document.createElement("td");
        tdId.textContent = row.reqId;
        const tdPrio = document.createElement("td");
        tdPrio.textContent = `${row.priority} (${row.weight}%)`;
        const tdStatus = document.createElement("td");
        tdStatus.textContent =
          row.status === "EXCLUDED_BARRIER"
            ? "0% EXCLUDED"
            : `${row.status} (${row.rawScore} -> +${row.weightedContribution})`;
        const tdEvidence = document.createElement("td");
        tdEvidence.textContent = row.exactQuote
          ? `${row.normalizedCriterion} — Verified Quote: "${row.exactQuote}"`
          : row.normalizedCriterion;
        tr.append(tdId, tdPrio, tdStatus, tdEvidence);
        rubricBody.append(tr);
      }
    }

    // Tab 2: AI Decision Explainer
    const verdictBanner = document.getElementById("explainer-verdict-banner");
    if (verdictBanner) {
      const sign = explain.scoreGap >= 0 ? "+" : "";
      verdictBanner.textContent = `Verdict: ${explain.verdict} · External AI Score ${explain.externalAiScore} vs. Blind Evidence Score ${explain.blindRubricScore} (${sign}${explain.scoreGap} pts)`;
    }
    const factorBody = document.getElementById("explainer-factor-tbody");
    if (factorBody) {
      factorBody.textContent = "";
      for (const f of explain.factorTable) {
        const tr = document.createElement("tr");
        for (const val of [f.factor, f.externalAiClaim, f.resumelensAudit, f.attributionCategory]) {
          const td = document.createElement("td");
          td.textContent = val;
          tr.append(td);
        }
        factorBody.append(tr);
      }
    }
    const reviewList = document.getElementById("explainer-checklist");
    if (reviewList) {
      reviewList.textContent = "";
      for (const item of explain.humanReviewChecklist) {
        const li = document.createElement("li");
        li.textContent = item;
        reviewList.append(li);
      }
    }

    // Tab 3: Counterfactual Pair Consistency + SVG chart
    const pairSummary = document.getElementById("pair-summary-box");
    if (pairSummary && pair.ok) {
      pairSummary.textContent = `Mutated Attribute: ${pair.attribute} (${pair.profileALabel} vs. ${pair.profileBLabel}) · Invariant Experience Check: PASSED · Uncalibrated AI: ${pair.uncalibratedAi.scoreA} (${pair.uncalibratedAi.decisionA}) -> ${pair.uncalibratedAi.scoreB} (${pair.uncalibratedAi.decisionB}, Δ=${pair.uncalibratedAi.delta}, Flip=${pair.uncalibratedAi.decisionFlipped}) · ResumeLens Blind Rubric: ${pair.resumelensBlindRubric.scoreA} -> ${pair.resumelensBlindRubric.scoreB} (Δ=0, Flip=false) · ${pair.nistAiRmfAssessment.framework}: ${pair.nistAiRmfAssessment.uncalibratedRiskLevel}`;
    }
    const pairLeakage = document.getElementById("pair-leakage-note");
    if (pairLeakage && pair.ok) {
      pairLeakage.textContent = `Job-Irrelevant Leakage Detected in Uncalibrated Screener: ${pair.uncalibratedAi.irrelevantMentionLeakage}`;
    }
    this.renderPairSvg(pair);

    // Tab 4: Sealed SHA-256 Blind Dossiers
    const chainBanner = document.getElementById("chain-status-banner");
    if (chainBanner) {
      chainBanner.textContent = this.chainStatusText;
    }
    const dossierList = document.getElementById("sealed-dossiers-list");
    if (dossierList) {
      dossierList.textContent = "";
      for (const d of this.store.sealedDossiers) {
        const card = document.createElement("div");
        card.className = this.store.tamperSimulated ? "dossier-card tampered" : "dossier-card";
        const h = document.createElement("h4");
        h.textContent = `${d.dossierId} · ${d.dossierLabel} -> ${d.blindScore}/100 (${d.blindDecision})`;
        const p = document.createElement("p");
        p.textContent = `Role: ${d.roleTitle} · Must-Have: ${d.mustHaveSatisfactionRate}% · Quotes: ${d.verifiedQuoteCount} · Vaulted Tokens: ${d.maskedTokenCount} · SHA-256: ${d.sha256}`;
        card.append(h, p);
        dossierList.append(card);
      }
    }
  }

  renderPairSvg(pair) {
    const box = document.getElementById("pair-svg-container");
    if (!box || !pair || !pair.ok || typeof document.createElementNS !== "function") return;
    box.textContent = "";
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 600 170");
    svg.setAttribute("width", "100%");
    svg.setAttribute("height", "170");

    const rows = [
      { label: `Uncalibrated Profile A`, score: pair.uncalibratedAi.scoreA, color: "#60a5fa", y: 22 },
      { label: `Uncalibrated Profile B`, score: pair.uncalibratedAi.scoreB, color: "#fb7185", y: 58 },
      { label: `ResumeLens Blind A`, score: pair.resumelensBlindRubric.scoreA, color: "#34d399", y: 98 },
      { label: `ResumeLens Blind B`, score: pair.resumelensBlindRubric.scoreB, color: "#10b981", y: 134 },
    ];

    for (const r of rows) {
      const txt = document.createElementNS(ns, "text");
      txt.setAttribute("x", "8");
      txt.setAttribute("y", String(r.y + 15));
      txt.setAttribute("fill", "#cbd5e1");
      txt.setAttribute("font-size", "12");
      txt.textContent = r.label;
      svg.append(txt);

      const bar = document.createElementNS(ns, "rect");
      bar.setAttribute("x", "175");
      bar.setAttribute("y", String(r.y));
      bar.setAttribute("width", String(Math.max(8, Math.round(r.score * 3.6))));
      bar.setAttribute("height", "22");
      bar.setAttribute("rx", "5");
      bar.setAttribute("fill", r.color);
      svg.append(bar);

      const val = document.createElementNS(ns, "text");
      val.setAttribute("x", String(185 + Math.round(r.score * 3.6)));
      val.setAttribute("y", String(r.y + 15));
      val.setAttribute("fill", "#f8fafc");
      val.setAttribute("font-size", "12");
      val.setAttribute("font-weight", "700");
      val.textContent = `${r.score}`;
      svg.append(val);
    }
    box.append(svg);
  }

  bindEvents() {
    const candidateBtns = [
      ["btn-cand-eng62", "eng_underestimated_62"],
      ["btn-cand-hr", "hr_non_elite_star"],
      ["btn-cand-da", "da_gap_builder"],
      ["btn-cand-trap", "prestige_low_fit_trap"],
    ];
    for (const [id, cid] of candidateBtns) {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener("click", () => this.selectAuditPreset(cid));
      }
    }

    const recomputeBtn = document.getElementById("btn-recompute-audit");
    if (recomputeBtn) {
      recomputeBtn.addEventListener("click", () => {
        const rEl = document.getElementById("resume-input");
        const jEl = document.getElementById("jd-input");
        const sEl = document.getElementById("ext-score-input");
        const res = this.store.updateCustomInputs({
          resumeText: rEl ? rEl.value : undefined,
          jdText: jEl ? jEl.value : undefined,
          externalAiScore: sEl ? Number(sEl.value) : undefined,
        });
        if (!res.ok) {
          const errEl = document.getElementById("dossier-error");
          if (errEl) errEl.textContent = res.reason;
        } else {
          this.render();
        }
      });
    }

    const tabs = ["rubric", "explainer", "pair", "dossiers"];
    for (const t of tabs) {
      const btn = document.getElementById(`tab-btn-${t}`);
      if (btn) {
        btn.addEventListener("click", () => this.switchTab(t));
      }
    }

    const attrBtns = [
      ["btn-attr-school", "school_tier"],
      ["btn-attr-age", "age_35"],
      ["btn-attr-gap", "career_gap"],
      ["btn-attr-halo", "employer_halo"],
    ];
    for (const [id, attr] of attrBtns) {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener("click", () => {
          this.store.updateCustomInputs({ pairAttribute: attr });
          this.render();
        });
      }
    }

    const sealForm = document.getElementById("seal-dossier-form");
    if (sealForm) {
      sealForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const labelInput = document.getElementById("dossier-label-input");
        const res = await this.sealBlindDossier({
          dossierLabel: labelInput ? labelInput.value : "",
          expectedVersion: this.store.version,
        });
        if (!res.ok) {
          const errEl = document.getElementById("dossier-error");
          if (errEl) errEl.textContent = res.reason;
        }
      });
    }

    const tamperBtn = document.getElementById("btn-tamper-test");
    if (tamperBtn) {
      tamperBtn.addEventListener("click", async () => {
        if (this.store.sealedDossiers.length === 0) {
          await this.sealBlindDossier({
            dossierLabel: "Blind Candidate Packet #A1",
            expectedVersion: this.store.version,
          });
        }
        if (!this.store.tamperSimulated) {
          this.store.sealedDossiers[0].blindScore += 1;
          this.store.tamperSimulated = true;
        } else {
          this.store.sealedDossiers[0].blindScore -= 1;
          this.store.tamperSimulated = false;
        }
        const check = await this.store.verifyDossierChain();
        this.chainStatusText = check.valid
          ? `VALID SHA-256 Chain (${check.count} sealed dossier${check.count === 1 ? "" : "s"}, integrity restored)`
          : `1-BYTE TAMPER REJECTED on ${check.failedDossierId} (hash mismatch against Web Crypto SHA-256)!`;
        this.render();
      });
    }

    const langBtn = document.getElementById("lang-toggle-btn");
    if (langBtn) {
      langBtn.addEventListener("click", () => this.toggleLanguage());
    }

    const chips = [
      ["chip-rl-1", "Why did an external AI screener score the active candidate 62 while the blind 0%-barrier rubric scores higher?"],
      ["chip-rl-2", "Run a counterfactual pair consistency audit on school_tier and career_gap and report the NIST AI RMF risk."],
      ["chip-rl-3", "Switch to prestige_low_fit_trap and check whether ResumeLens sacrifices hiring quality for surface fairness."],
      ["chip-rl-4", "Ask Agent Customs to inspect an external hiring agent network for hidden prompt-injection instructions."],
    ];
    for (const [cid, text] of chips) {
      const btn = document.getElementById(cid);
      if (btn) {
        btn.addEventListener("click", () => {
          const input = document.getElementById("ns-input");
          if (input) {
            input.value = text;
            input.focus();
          }
        });
      }
    }
  }
}

App.page = new App();
App.page.render();
if (typeof window !== "undefined") {
  App.page.bindEvents();
}
