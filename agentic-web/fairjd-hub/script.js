// Page controller for FairJD Hub. Exports App.page so manual UI buttons and site-actions.js share one instance.
import { FairJdStore } from "./js/fairjd-store.js";

export class App {
  constructor() {
    this.store = new FairJdStore();
    this.lang = "en";
    this.lastReceipt = null;
  }

  static roleIds() {
    return FairJdStore.roleTemplateIds();
  }

  readPageFacts() {
    const policyEl = document.getElementById("hub-policy-note");
    const peerLinkEl = document.getElementById("resumelens-desk-link");
    const guardLinkEl = document.getElementById("guard-peer-link");
    const quorumLinkEl = document.getElementById("quorum-peer-link");
    return {
      standardPolicy: policyEl ? policyEl.textContent.trim() : "",
      companionCandidateVaultUrl: peerLinkEl ? peerLinkEl.href : "",
      openAgenticGuardUrl: guardLinkEl ? guardLinkEl.href : "",
      quorumBusUrl: quorumLinkEl ? quorumLinkEl.href : "",
    };
  }

  getState() {
    const state = this.store.getState(this.readPageFacts());
    state.lastPublishedReceipt = structuredClone(this.lastReceipt);
    return state;
  }

  auditRawJd(jdText) {
    return this.store.auditRawJd(jdText);
  }

  selectRoleTemplate(roleId) {
    const result = this.store.selectRoleTemplate(roleId);
    if (!result.ok) {
      return result;
    }
    this.clearError();
    this.render();
    return result;
  }

  updateDraftJd(jdText) {
    const result = this.store.updateDraftJd(jdText);
    if (!result.ok) {
      return result;
    }
    this.clearError();
    this.render();
    return result;
  }

  checkPublishRubric(args) {
    return this.store.checkPublishRubric(args);
  }

  async publishCertifiedRubric(args) {
    const result = await this.store.publishCertifiedRubric(args);
    if (!result.ok) {
      return result;
    }
    this.lastReceipt = result.receipt;
    this.clearError();
    this.render();
    return result;
  }

  clearError() {
    const errEl = document.getElementById("publish-error");
    if (errEl) {
      errEl.textContent = "";
    }
  }

  toggleLanguage() {
    this.lang = this.lang === "en" ? "zh" : "en";
    const btn = document.getElementById("lang-toggle-btn");
    if (btn) {
      btn.textContent = this.lang === "en" ? "中文 / EN" : "EN / 中文";
    }
    const sub = document.getElementById("hero-subtitle");
    if (sub) {
      sub.textContent =
        this.lang === "en"
          ? "Open Agentic Web Employer Rubric Registry — Decompose JDs into verifiable Must-Have & Nice-to-Have criteria and strip non-competency barriers (school prestige, age caps, career-gap bans) to 0% weight."
          : "开放智能体网络招聘方岗位标准注册站 —— 将原始 JD 拆解为必要与加分可验证条件，并将 985 名校/年龄上限/无空窗期等非能力门槛强制剥离为 0% 权重。";
    }
    this.render();
  }

  render() {
    const state = this.store.getState();
    const norm = state.activeNormalization;

    const editor = document.getElementById("jd-input");
    if (editor && editor.value !== state.activeJdText) {
      editor.value = state.activeJdText;
    }

    const verEl = document.getElementById("draft-version-badge");
    if (verEl) {
      verEl.textContent = `Draft v${state.version}`;
    }

    const compEl = document.getElementById("metric-comparability");
    if (compEl && norm.ok) {
      compEl.textContent = `${norm.comparabilityBefore} -> ${norm.comparabilityAfter}`;
    }
    const mustEl = document.getElementById("metric-must");
    if (mustEl && norm.ok) {
      mustEl.textContent = `${norm.mustHaveCount}`;
    }
    const niceEl = document.getElementById("metric-nice");
    if (niceEl && norm.ok) {
      niceEl.textContent = `${norm.niceToHaveCount}`;
    }
    const barEl = document.getElementById("metric-barriers");
    if (barEl && norm.ok) {
      barEl.textContent = `${norm.barrierCount}`;
    }

    const barriersBox = document.getElementById("barrier-warnings-list");
    if (barriersBox && norm.ok) {
      barriersBox.textContent = "";
      for (const b of norm.barrierWarnings) {
        const card = document.createElement("div");
        card.className = "barrier-card";
        const title = document.createElement("strong");
        title.textContent = `${b.barrierType} — Trigger: "${b.triggerPhrase}" (0% Weight)`;
        const desc = document.createElement("p");
        desc.textContent = `${b.riskExplanation} Action: ${b.recommendation}`;
        card.append(title, desc);
        barriersBox.append(card);
      }
    }

    const rubricBody = document.getElementById("rubric-table-body");
    if (rubricBody && norm.ok) {
      rubricBody.textContent = "";
      for (const req of norm.requirements) {
        const tr = document.createElement("tr");
        const tdId = document.createElement("td");
        tdId.textContent = req.reqId;
        const tdPrio = document.createElement("td");
        tdPrio.textContent = req.priority;
        const tdWeight = document.createElement("td");
        tdWeight.textContent = `${req.weight}%`;
        const tdCrit = document.createElement("td");
        tdCrit.textContent = `${req.normalizedCriterion} [${req.verifiableEvidenceRule}]`;
        tr.append(tdId, tdPrio, tdWeight, tdCrit);
        rubricBody.append(tr);
      }
    }

    const regBox = document.getElementById("certified-registry-list");
    if (regBox) {
      regBox.textContent = "";
      for (const cert of state.certifiedRegistry) {
        const item = document.createElement("div");
        item.className = "registry-card";
        const h = document.createElement("h4");
        h.textContent = `${cert.certId} · ${cert.roleTitle} (${cert.certifiedBy})`;
        const meta = document.createElement("p");
        meta.textContent = `Comparability ${cert.comparabilityBefore} -> ${cert.comparabilityAfter} · Must-Have: ${cert.mustHaveCount} · Nice-to-Have: ${cert.niceToHaveCount} · 0%-Barriers Stripped: ${cert.strippedBarrierCount} · SHA-256: ${String(cert.sha256).slice(0, 18)}...`;
        item.append(h, meta);
        regBox.append(item);
      }
    }

    const receiptBox = document.getElementById("latest-receipt-banner");
    if (receiptBox) {
      receiptBox.textContent = this.lastReceipt
        ? `Latest Certified Seal: ${this.lastReceipt.certId} (${this.lastReceipt.roleTitle}) by ${this.lastReceipt.certifiedBy} · SHA-256 ${this.lastReceipt.sha256.slice(0, 20)}...`
        : "No custom rubric sealed in this session yet.";
    }
  }

  bindEvents() {
    const presetButtons = [
      ["btn-role-hr", "hr_specialist"],
      ["btn-role-da", "data_analyst"],
      ["btn-role-ai", "ai_product_engineer"],
    ];
    for (const [id, roleId] of presetButtons) {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener("click", () => {
          this.selectRoleTemplate(roleId);
        });
      }
    }

    const normalizeBtn = document.getElementById("btn-normalize-draft");
    if (normalizeBtn) {
      normalizeBtn.addEventListener("click", () => {
        const editor = document.getElementById("jd-input");
        const res = this.updateDraftJd(editor ? editor.value : "");
        if (!res.ok) {
          const errEl = document.getElementById("publish-error");
          if (errEl) errEl.textContent = res.reason;
        }
      });
    }

    const publishForm = document.getElementById("publish-rubric-form");
    if (publishForm) {
      publishForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const orgInput = document.getElementById("publisher-org-input");
        const org = orgInput ? orgInput.value : "";
        const res = await this.publishCertifiedRubric({
          publisherOrg: org,
          expectedVersion: this.store.version,
        });
        if (!res.ok) {
          const errEl = document.getElementById("publish-error");
          if (errEl) errEl.textContent = res.reason;
        }
      });
    }

    const langBtn = document.getElementById("lang-toggle-btn");
    if (langBtn) {
      langBtn.addEventListener("click", () => this.toggleLanguage());
    }

    const chipIds = [
      ["chip-q1", "List the certified 0%-barrier job rubrics on FairJD Hub and compare their Must-Have criteria."],
      ["chip-q2", "Switch the active JD template to data_analyst and explain which non-competency barriers were stripped to 0% weight."],
      ["chip-q3", "Ask Agent Customs to inspect an external hiring agent network before linking to it."],
    ];
    for (const [cid, promptText] of chipIds) {
      const chip = document.getElementById(cid);
      if (chip) {
        chip.addEventListener("click", () => {
          const input = document.getElementById("ns-input");
          if (input) {
            input.value = promptText;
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
