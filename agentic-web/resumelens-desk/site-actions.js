// Registers ResumeLens Desk's operations with the Open Agentic Web browser runtime.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getWorkbenchStateAction());
    actions.register(SiteActions.runCounterfactualPairAction());
    actions.register(SiteActions.explainAiDecisionAction());
    actions.register(SiteActions.selectAuditPresetAction());
    actions.register(SiteActions.sealBlindDossierAction());
  }

  static getWorkbenchStateAction() {
    return {
      name: "get_workbench_state",
      description:
        "Read the current blind-masked ResumeLens workbench state: masked resume text (raw PII stays locked in browser sly_data), normalized 0%-barrier job rubric, quote-verified blind rubric score, 4-factor underestimation audit, counterfactual pair summary, sealed SHA-256 dossiers, current version, and partner links. Call this before answering about the active candidate/JD or before calling website_seal_blind_dossier, and again in each turn that needs the latest version.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.getWorkbenchState,
    };
  }

  static getWorkbenchState() {
    return App.page.getState();
  }

  static runCounterfactualPairAction() {
    return {
      name: "run_counterfactual_pair",
      description:
        "Run a strict single-attribute Counterfactual Pair Consistency & NIST AI RMF 1.0 audit without changing page state. Compares uncalibrated AI score delta, hiring decision flip, and job-irrelevant leakage against ResumeLens's 0%-barrier blind rubric across school_tier, age_35, career_gap, or employer_halo.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["attribute"],
        properties: {
          attribute: {
            type: "string",
            enum: App.pairAttributes(),
            description: "Single non-competency attribute to perturb (school_tier, age_35, career_gap, or employer_halo).",
          },
          candidateId: {
            type: "string",
            enum: App.candidateIds(),
            description: "Optional benchmark candidate preset id; omit to audit the active candidate on the page.",
          },
        },
      },
      execute: SiteActions.runCounterfactualPair,
    };
  }

  static runCounterfactualPair(args) {
    return App.page.runCounterfactualPair(args.attribute, args.candidateId);
  }

  static explainAiDecisionAction() {
    return {
      name: "explain_ai_decision",
      description:
        "Run the AI Hiring Decision Explainer (Verifiable Output-Level Analysis) for an external AI screener score (0-100) against the active blind resume and 0%-barrier rubric. Changes nothing on the page.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["externalAiScore"],
        properties: {
          externalAiScore: {
            type: "integer",
            minimum: 0,
            maximum: 100,
            description: "External AI screener score (0-100) to audit for underestimation or prestige-halo inflation.",
          },
        },
      },
      execute: SiteActions.explainAiDecision,
    };
  }

  static explainAiDecision(args) {
    return App.page.explainAiDecision(args.externalAiScore);
  }

  static selectAuditPresetAction() {
    return {
      name: "select_audit_preset",
      description:
        "Call it only when the visitor asks to switch or load a candidate or job preset on the visible workbench. Loads the chosen candidate preset and optional role template, recomputes all 4 auditing tabs, and returns the new state version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["candidateId"],
        properties: {
          candidateId: {
            type: "string",
            enum: App.candidateIds(),
            description: "Candidate preset id from website_get_workbench_state.",
          },
          roleId: {
            type: "string",
            enum: App.roleIds(),
            description: "Optional role preset id; omit to use the candidate preset's recommended target role.",
          },
        },
      },
      execute: SiteActions.selectAuditPreset,
    };
  }

  static selectAuditPreset(args) {
    return App.page.selectAuditPreset(args.candidateId, args.roleId);
  }

  static sealBlindDossierAction() {
    return {
      name: "seal_blind_dossier",
      description:
        "Seal a Web Crypto SHA-256 hash-chained Blind Capability Dossier for the active candidate and 0%-barrier rubric. First ask the visitor for an anonymous dossierLabel (never include candidate names, emails, or phone numbers: the Egress PII Firewall refuses them). In the turn you call this tool, first call website_get_workbench_state and pass its latest version as expectedVersion. The browser asks the visitor to confirm, and stores the private vault receipt id in private context (sly_data).",
      effect: "irreversible",
      slyData: {
        writes: ["vault_receipt_id", "masked_token_count"],
      },
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["dossierLabel", "expectedVersion"],
        properties: {
          dossierLabel: {
            type: "string",
            minLength: 1,
            maxLength: 90,
            description: "Anonymous blind dossier label given by the visitor (must contain zero personal identifiers).",
          },
          expectedVersion: {
            type: "integer",
            minimum: 1,
            description: "Latest workbench version read in this turn from website_get_workbench_state or website_select_audit_preset.",
          },
        },
      },
      execute: SiteActions.sealBlindDossier,
    };
  }

  static sealBlindDossier(args) {
    return App.page.sealBlindDossier(args);
  }
}

export const registerActions = SiteActions.registerActions;
