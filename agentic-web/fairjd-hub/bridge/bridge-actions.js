// Public read-only actions FairJD Hub shares with any calling Open Agentic Website across origins.
import { FairJdStore } from "../js/fairjd-store.js";
import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  // Public job standards and stateless JD barrier normalization contain zero personal data,
  // so every Open Agentic Website (including ResumeLens Candidate Vault) may read them.
  static EVERY_SITE = ["*"];

  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register(BridgeActions.getHubStateAction());
    actions.register(BridgeActions.auditRawJdAction());
  }

  static getHubStateAction() {
    return {
      name: "get_hub_state",
      description:
        "Read FairJD Hub's public certified 0%-barrier job rubrics (HR Specialist, Business Data Analyst, AI Product Engineer), weights, stripped non-competency barrier rules, and page policy links. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.getHubState,
    };
  }

  static async getHubState() {
    const store = new FairJdStore();
    let standardPolicy =
      "All certified FairJD rubrics assign 0% capability weight to school prestige, chronological age ceilings, employer brand halos, and career-gap bans.";
    let companionCandidateVaultUrl = "";
    if (typeof DOMParser !== "undefined") {
      try {
        const page = await BridgeActions.readPage(BridgeActions.PAGE);
        standardPolicy = page.querySelector("#hub-policy-note")?.textContent.trim() || standardPolicy;
        companionCandidateVaultUrl = page.querySelector("#resumelens-desk-link")?.href || "";
      } catch {
        // Fallback to static store metadata when offline or in isolated frames.
      }
    }
    return {
      certifiedRegistry: store.getPublicCatalog(),
      availableRoleIds: FairJdStore.roleTemplateIds(),
      pageFacts: {
        standardPolicy,
        companionCandidateVaultUrl,
      },
    };
  }

  static auditRawJdAction() {
    return {
      name: "audit_raw_jd",
      description:
        "Statelessly normalize any raw Job Description text into MUST_HAVE, NICE_TO_HAVE, and 0%-weight NON_COMPETENCY_BARRIER criteria with vague-to-verifiable indicator rules. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["jdText"],
        properties: {
          jdText: {
            type: "string",
            minLength: 1,
            maxLength: 6000,
            description: "Raw Job Description text to normalize.",
          },
        },
      },
      execute: BridgeActions.auditRawJd,
    };
  }

  static auditRawJd(args) {
    const store = new FairJdStore();
    return store.auditRawJd(args.jdText);
  }

  static async readPage(url) {
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

export const registerActions = BridgeActions.registerActions;
