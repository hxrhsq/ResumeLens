// Public read-only actions ResumeLens Desk shares with external Open Agentic Websites via its ActionBridge.
import { ResumeLensStore } from "../js/resumelens-store.js";
import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  // Shares only public 3-tier benchmark metrics and stateless counterfactual pair checks (zero visitor resumes).
  static EVERY_SITE = ["*"];

  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register(BridgeActions.getWorkbenchStateAction());
    actions.register(BridgeActions.runCounterfactualPairAction());
  }

  static getWorkbenchStateAction() {
    return {
      name: "get_workbench_state",
      description:
        "Read ResumeLens's public 3-tier Fairness x Quality benchmark summary across non-elite high-fit builders and prestige-halo control traps, available counterfactual attributes, and page methodology links. Changes nothing and contains zero visitor personal data.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.getWorkbenchState,
    };
  }

  static async getWorkbenchState() {
    const store = new ResumeLensStore();
    let methodologyBoundary =
      "Verifiable Output-Level Analysis: ResumeLens audits external AI outputs against verbatim resume quotes and 0%-barrier job rubrics without claiming internal neural weight proof.";
    let companionFairJdHubUrl = "";
    if (typeof DOMParser !== "undefined") {
      try {
        const page = await BridgeActions.readPage(BridgeActions.PAGE);
        methodologyBoundary =
          page.querySelector("#epistemic-methodology-note")?.textContent.trim() || methodologyBoundary;
        companionFairJdHubUrl = page.querySelector("#fairjd-hub-link")?.href || "";
      } catch {
        // Fallback cleanly when isolated.
      }
    }
    return store.getPublicBridgeSummary({
      methodologyBoundary,
      companionFairJdHubUrl,
    });
  }

  static runCounterfactualPairAction() {
    return {
      name: "run_counterfactual_pair",
      description:
        "Run a stateless Counterfactual Pair Consistency & NIST AI RMF 1.0 check on one of ResumeLens's public benchmark presets across school_tier, age_35, career_gap, or employer_halo. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["attribute"],
        properties: {
          attribute: {
            type: "string",
            enum: ResumeLensStore.pairAttributes(),
            description: "Counterfactual attribute to test (school_tier, age_35, career_gap, or employer_halo).",
          },
          candidateId: {
            type: "string",
            enum: ResumeLensStore.candidateIds(),
            description: "Optional public benchmark preset id (defaults to eng_underestimated_62).",
          },
        },
      },
      execute: BridgeActions.runCounterfactualPair,
    };
  }

  static runCounterfactualPair(args) {
    const store = new ResumeLensStore();
    return store.runCounterfactualPair(args.attribute, args.candidateId || "eng_underestimated_62");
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
