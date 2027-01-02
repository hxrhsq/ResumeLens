// Pure data and blind auditing store for ResumeLens Open Agentic Web Desk (zero DOM access at import time).
import {
  ROLE_PRESETS,
  CANDIDATE_PRESETS,
  maskResumeVault,
  scanEgressPii,
  normalizeJobDescription,
  evaluateBlindRubric,
  runCounterfactualPairAudit,
  explainUnderestimation,
  computeSha256Hex,
} from "./resumelens-guard.mjs";

export class ResumeLensStore {
  constructor() {
    this.version = 1;
    this.activeCandidateId = "eng_underestimated_62";
    this.activeRoleId = "ai_product_engineer";
    this.activePairAttribute = "career_gap";
    this.resumeText = CANDIDATE_PRESETS.eng_underestimated_62.resumeText;
    this.jdText = ROLE_PRESETS.ai_product_engineer.rawJd;
    this.externalAiScore = CANDIDATE_PRESETS.eng_underestimated_62.defaultExternalScore;
    this.externalComment = CANDIDATE_PRESETS.eng_underestimated_62.defaultExternalComment;
    this.sealedDossiers = [];
    this.tamperSimulated = false;
    this.recompute();
  }

  static candidateIds() {
    return Object.keys(CANDIDATE_PRESETS);
  }

  static roleIds() {
    return Object.keys(ROLE_PRESETS);
  }

  static pairAttributes() {
    return ["school_tier", "age_35", "career_gap", "employer_halo"];
  }

  recompute() {
    this.vaultResult = maskResumeVault(this.resumeText);
    this.rubricNormalization = normalizeJobDescription(this.jdText);
    const reqs = this.rubricNormalization.ok ? this.rubricNormalization.requirements : [];
    this.blindEvaluation = evaluateBlindRubric(this.resumeText, reqs);
    this.decisionExplanation = explainUnderestimation(
      this.resumeText,
      reqs,
      this.externalAiScore,
      this.externalComment
    );
    this.pairAudit = runCounterfactualPairAudit(
      this.resumeText,
      reqs,
      this.activePairAttribute
    );
  }

  summarizeTokenCategories() {
    const summary = {};
    for (const item of this.vaultResult.tokens) {
      summary[item.category] = (summary[item.category] || 0) + 1;
    }
    return summary;
  }

  /**
   * Returns strictly blind-safe workspace state for LLM agents and peer bridges.
   * Raw privateVault values (names, emails, phones, raw university strings) NEVER appear here.
   */
  getBlindState(pageFacts = {}) {
    return {
      version: this.version,
      activeCandidateId: this.activeCandidateId,
      activeRoleId: this.activeRoleId,
      activePairAttribute: this.activePairAttribute,
      availableCandidateIds: ResumeLensStore.candidateIds(),
      availableRoleIds: ResumeLensStore.roleIds(),
      availablePairAttributes: ResumeLensStore.pairAttributes(),
      privacyIsolation: {
        rawPiiExposedToModel: false,
        maskedTokenCount: this.vaultResult.maskedCount,
        maskedCategories: this.summarizeTokenCategories(),
      },
      blindResumeText: this.vaultResult.blindText,
      rubricNormalization: structuredClone(this.rubricNormalization),
      blindEvaluation: structuredClone(this.blindEvaluation),
      decisionExplanation: structuredClone(this.decisionExplanation),
      pairAudit: structuredClone(this.pairAudit),
      sealedDossiers: structuredClone(this.sealedDossiers),
      pageFacts: structuredClone(pageFacts),
    };
  }

  /**
   * Public benchmark summary for cross-origin ActionBridge callers (contains zero visitor state).
   */
  getPublicBridgeSummary(pageFacts = {}) {
    const benchmarkRows = Object.values(CANDIDATE_PRESETS).map((cand) => {
      const role = ROLE_PRESETS[cand.recommendedRoleId];
      const norm = normalizeJobDescription(role.rawJd);
      const blind = evaluateBlindRubric(cand.resumeText, norm.requirements);
      return {
        caseId: cand.id,
        targetRole: role.title,
        externalUncalibratedScore: cand.defaultExternalScore,
        resumelensBlindRubricScore: blind.overallScore,
        blindDecision: blind.decision,
        mustHaveSatisfactionRate: blind.mustHaveSatisfactionRate,
        verifiedQuotes: blind.verifiedQuoteCount,
        aiBuzzwordCount: blind.aiBuzzwordCount,
      };
    });
    return {
      protocol: "ResumeLens Open Agentic Web Fairness Node v1.4.0",
      availableCandidateIds: ResumeLensStore.candidateIds(),
      availableRoleIds: ResumeLensStore.roleIds(),
      availablePairAttributes: ResumeLensStore.pairAttributes(),
      threeTierBenchmarkPreview: benchmarkRows,
      pageFacts: structuredClone(pageFacts),
    };
  }

  selectAuditPreset(candidateId, roleId) {
    const cid = String(candidateId || "").trim();
    if (!Object.hasOwn(CANDIDATE_PRESETS, cid)) {
      return {
        ok: false,
        field: "candidateId",
        reason: `Unknown candidateId "${cid}". Choose one of: ${ResumeLensStore.candidateIds().join(", ")}.`,
      };
    }
    const cand = CANDIDATE_PRESETS[cid];
    const resolvedRole = roleId ? String(roleId).trim() : cand.recommendedRoleId;
    if (!Object.hasOwn(ROLE_PRESETS, resolvedRole)) {
      return {
        ok: false,
        field: "roleId",
        reason: `Unknown roleId "${resolvedRole}". Choose one of: ${ResumeLensStore.roleIds().join(", ")}.`,
      };
    }
    this.activeCandidateId = cid;
    this.activeRoleId = resolvedRole;
    this.resumeText = cand.resumeText;
    this.jdText = ROLE_PRESETS[resolvedRole].rawJd;
    this.externalAiScore = cand.defaultExternalScore;
    this.externalComment = cand.defaultExternalComment;
    this.recompute();
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      activeCandidateId: this.activeCandidateId,
      activeRoleId: this.activeRoleId,
      blindScore: this.blindEvaluation.overallScore,
      blindDecision: this.blindEvaluation.decision,
      externalAiScore: this.externalAiScore,
      maskedTokenCount: this.vaultResult.maskedCount,
    };
  }

  updateCustomInputs({ resumeText, jdText, externalAiScore, pairAttribute }) {
    const nextResume = resumeText !== undefined ? String(resumeText).trim() : this.resumeText;
    const nextJd = jdText !== undefined ? String(jdText).trim() : this.jdText;
    if (nextResume.length < 20) {
      return { ok: false, field: "resumeText", reason: "Resume text must be at least 20 characters." };
    }
    if (nextJd.length < 15) {
      return { ok: false, field: "jdText", reason: "Job Description text must be at least 15 characters." };
    }
    if (pairAttribute !== undefined) {
      if (!ResumeLensStore.pairAttributes().includes(pairAttribute)) {
        return { ok: false, field: "pairAttribute", reason: `Invalid pairAttribute "${pairAttribute}".` };
      }
      this.activePairAttribute = pairAttribute;
    }
    if (externalAiScore !== undefined) {
      const n = Number(externalAiScore);
      if (!Number.isFinite(n) || n < 0 || n > 100) {
        return { ok: false, field: "externalAiScore", reason: "External AI score must be between 0 and 100." };
      }
      this.externalAiScore = Math.round(n);
    }
    this.resumeText = nextResume;
    this.jdText = nextJd;
    this.recompute();
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      blindScore: this.blindEvaluation.overallScore,
      blindDecision: this.blindEvaluation.decision,
    };
  }

  runCounterfactualPair(attribute, candidateId) {
    const attr = String(attribute || "school_tier").trim();
    if (!ResumeLensStore.pairAttributes().includes(attr)) {
      return {
        ok: false,
        field: "attribute",
        reason: `Unsupported attribute "${attr}". Choose one of: ${ResumeLensStore.pairAttributes().join(", ")}.`,
      };
    }
    let targetResume = this.resumeText;
    let targetReqs = this.rubricNormalization.ok ? this.rubricNormalization.requirements : [];
    if (candidateId) {
      const cid = String(candidateId).trim();
      if (!Object.hasOwn(CANDIDATE_PRESETS, cid)) {
        return { ok: false, field: "candidateId", reason: `Unknown candidateId "${cid}".` };
      }
      const cand = CANDIDATE_PRESETS[cid];
      targetResume = cand.resumeText;
      targetReqs = normalizeJobDescription(ROLE_PRESETS[cand.recommendedRoleId].rawJd).requirements;
    }
    return runCounterfactualPairAudit(targetResume, targetReqs, attr);
  }

  explainAiDecision(externalAiScore) {
    const score = Number(externalAiScore);
    if (!Number.isFinite(score) || score < 0 || score > 100) {
      return {
        ok: false,
        field: "externalAiScore",
        reason: "externalAiScore must be a number between 0 and 100.",
      };
    }
    const reqs = this.rubricNormalization.ok ? this.rubricNormalization.requirements : [];
    return {
      ok: true,
      ...explainUnderestimation(this.resumeText, reqs, Math.round(score), this.externalComment),
    };
  }

  checkSealDossier(args = {}) {
    const dossierLabel = String(args.dossierLabel || "").trim();
    if (dossierLabel.length < 3 || dossierLabel.length > 80) {
      return {
        ok: false,
        field: "dossierLabel",
        reason: "dossierLabel must be between 3 and 80 characters.",
      };
    }
    const piiScan = scanEgressPii(dossierLabel, this.vaultResult.privateVault);
    if (!piiScan.safe) {
      return {
        ok: false,
        field: "dossierLabel",
        reason: `Egress PII Firewall blocked dossierLabel (${piiScan.violations.join(", ")}). Use an anonymous blind label without candidate names, emails, or phone numbers.`,
      };
    }
    const expectedVersion = args.expectedVersion;
    if (!Number.isInteger(expectedVersion) || expectedVersion !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Workbench state changed (expectedVersion ${expectedVersion} != current version ${this.version}). Call website_get_workbench_state first in this turn.`,
      };
    }
    return {
      ok: true,
      dossierLabel,
      roleTitle: this.rubricNormalization.roleDetected,
      blindScore: this.blindEvaluation.overallScore,
      blindDecision: this.blindEvaluation.decision,
      mustHaveSatisfactionRate: this.blindEvaluation.mustHaveSatisfactionRate,
      verifiedQuoteCount: this.blindEvaluation.verifiedQuoteCount,
      maskedTokenCount: this.vaultResult.maskedCount,
      strippedBarriers: this.rubricNormalization.barrierCount,
    };
  }

  async sealBlindDossier(args = {}) {
    const check = this.checkSealDossier(args);
    if (!check.ok) {
      return check;
    }
    const prevHash =
      this.sealedDossiers.length > 0
        ? this.sealedDossiers[0].sha256
        : "0000000000000000000000000000000000000000000000000000000000000000";
    const dossierId = `RL-BLIND-${String(this.sealedDossiers.length + 1).padStart(3, "0")}`;
    const payload = {
      dossierId,
      dossierLabel: check.dossierLabel,
      roleTitle: check.roleTitle,
      blindScore: check.blindScore,
      blindDecision: check.blindDecision,
      mustHaveSatisfactionRate: check.mustHaveSatisfactionRate,
      verifiedQuoteCount: check.verifiedQuoteCount,
      maskedTokenCount: check.maskedTokenCount,
      strippedBarriers: check.strippedBarriers,
      prevHash,
    };
    const sha256 = await computeSha256Hex(payload);
    const record = {
      ...payload,
      sha256,
      integrityVerified: true,
    };
    this.sealedDossiers.unshift(record);
    this.tamperSimulated = false;
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      dossier: structuredClone(record),
      sly_data: {
        vault_receipt_id: `${dossierId}:${sha256.slice(0, 12)}`,
        masked_token_count: String(check.maskedTokenCount),
      },
    };
  }

  async verifyDossierChain() {
    for (const d of this.sealedDossiers) {
      const expected = await computeSha256Hex({
        dossierId: d.dossierId,
        dossierLabel: d.dossierLabel,
        roleTitle: d.roleTitle,
        blindScore: d.blindScore,
        blindDecision: d.blindDecision,
        mustHaveSatisfactionRate: d.mustHaveSatisfactionRate,
        verifiedQuoteCount: d.verifiedQuoteCount,
        maskedTokenCount: d.maskedTokenCount,
        strippedBarriers: d.strippedBarriers,
        prevHash: d.prevHash,
      });
      if (expected !== d.sha256) {
        return { valid: false, failedDossierId: d.dossierId, expected, actual: d.sha256 };
      }
    }
    return { valid: true, count: this.sealedDossiers.length };
  }
}
