// Registers FairJD Hub's operations with the Open Agentic Web browser runtime.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.getHubStateAction());
    actions.register(SiteActions.auditRawJdAction());
    actions.register(SiteActions.selectRoleTemplateAction());
    actions.register(SiteActions.publishCertifiedRubricAction());
  }

  static getHubStateAction() {
    return {
      name: "get_hub_state",
      description:
        "Read the current FairJD Hub state: certified 0%-barrier job rubrics, the active JD normalization breakdown, current draft version, latest sealed certificate, and page policy links. Call this before answering questions about certified rubrics or before calling website_publish_certified_rubric, and again in each turn that needs the current version.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: SiteActions.getHubState,
    };
  }

  static getHubState() {
    return App.page.getState();
  }

  static auditRawJdAction() {
    return {
      name: "audit_raw_jd",
      description:
        "Normalize and audit any raw Job Description text without changing the visible page draft. Decomposes clauses into MUST_HAVE, NICE_TO_HAVE, and 0%-weight NON_COMPETENCY_BARRIER items, converts vague buzzwords into verifiable rubric rules, and returns before/after comparability scores.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["jdText"],
        properties: {
          jdText: {
            type: "string",
            minLength: 1,
            maxLength: 6000,
            description: "Raw Job Description text to decompose and audit for non-competency barriers.",
          },
        },
      },
      execute: SiteActions.auditRawJd,
    };
  }

  static auditRawJd(args) {
    return App.page.auditRawJd(args.jdText);
  }

  static selectRoleTemplateAction() {
    return {
      name: "select_role_template",
      description:
        "Call it only when the visitor asks to load or switch a role template on the page. Loads one of FairJD Hub's built-in role templates into the active normalizer workbench and returns the updated normalization and new draft version.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["roleId"],
        properties: {
          roleId: {
            type: "string",
            enum: App.roleIds(),
            description: "Built-in role template id from website_get_hub_state (hr_specialist, data_analyst, or ai_product_engineer).",
          },
        },
      },
      execute: SiteActions.selectRoleTemplate,
    };
  }

  static selectRoleTemplate(args) {
    return App.page.selectRoleTemplate(args.roleId);
  }

  static publishCertifiedRubricAction() {
    return {
      name: "publish_certified_rubric",
      description:
        "Seal and publish the active normalized 0%-barrier job rubric to FairJD Hub's Certified Rubric Registry with a SHA-256 certificate. First ask the visitor for their publisher organization name if they have not given one. In the turn you call this tool, first call website_get_hub_state and wait for its result so you pass the latest expectedVersion. The browser asks the visitor to confirm before anything is published.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["publisherOrg", "expectedVersion"],
        properties: {
          publisherOrg: {
            type: "string",
            minLength: 1,
            maxLength: 90,
            description: "Hiring team or organization name given by the visitor.",
          },
          expectedVersion: {
            type: "integer",
            minimum: 1,
            description: "Latest draft version read in this turn from website_get_hub_state or website_select_role_template.",
          },
        },
      },
      execute: SiteActions.publishCertifiedRubric,
    };
  }

  static publishCertifiedRubric(args) {
    return App.page.publishCertifiedRubric(args);
  }
}

export const registerActions = SiteActions.registerActions;
