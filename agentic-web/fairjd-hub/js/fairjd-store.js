// Pure data and business rules for FairJD Hub (zero DOM access at import time).
import {
  ROLE_PRESETS,
  normalizeJobDescription,
  computeSha256Hex,
} from "./resumelens-guard.mjs";

export class FairJdStore {
  constructor() {
    this.version = 1;
    this.activeRoleId = "hr_specialist";
    this.activeJdText = ROLE_PRESETS.hr_specialist.rawJd;
    this.activeNormalization = normalizeJobDescription(this.activeJdText);
    this.certifiedRegistry = FairJdStore.seedRegistry();
  }

  static seedRegistry() {
    return Object.values(ROLE_PRESETS).map((preset, idx) => {
      const norm = normalizeJobDescription(preset.rawJd);
      return {
        certId: `FJD-2027-00${idx + 1}`,
        roleId: preset.id,
        roleTitle: preset.title,
        department: preset.department,
        mustHaveCount: norm.mustHaveCount,
        niceToHaveCount: norm.niceToHaveCount,
        strippedBarrierCount: norm.barrierCount,
        comparabilityBefore: norm.comparabilityBefore,
        comparabilityAfter: norm.comparabilityAfter,
        requirements: norm.requirements,
        sha256: `seed-${preset.id}-0pct-barrier-verified`,
        certifiedBy: "FairJD Standards Board",
      };
    });
  }

  static roleTemplateIds() {
    return Object.keys(ROLE_PRESETS);
  }

  getPublicCatalog() {
    return structuredClone(this.certifiedRegistry);
  }

  getState(pageFacts = {}) {
    return {
      version: this.version,
      activeRoleId: this.activeRoleId,
      activeJdText: this.activeJdText,
      activeNormalization: structuredClone(this.activeNormalization),
      certifiedRegistry: structuredClone(this.certifiedRegistry),
      availableRoleIds: FairJdStore.roleTemplateIds(),
      pageFacts: structuredClone(pageFacts),
    };
  }

  auditRawJd(jdText) {
    const text = String(jdText || "").trim();
    if (text.length < 15) {
      return {
        ok: false,
        field: "jdText",
        reason: "Please provide a Job Description of at least 15 characters.",
      };
    }
    if (text.length > 6000) {
      return {
        ok: false,
        field: "jdText",
        reason: "Job Description must be 6,000 characters or fewer.",
      };
    }
    return normalizeJobDescription(text);
  }

  selectRoleTemplate(roleId) {
    const id = String(roleId || "").trim();
    if (!Object.hasOwn(ROLE_PRESETS, id)) {
      return {
        ok: false,
        field: "roleId",
        reason: `Unknown roleId "${id}". Choose one of: ${FairJdStore.roleTemplateIds().join(", ")}.`,
      };
    }
    const preset = ROLE_PRESETS[id];
    this.activeRoleId = id;
    this.activeJdText = preset.rawJd;
    this.activeNormalization = normalizeJobDescription(this.activeJdText);
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      activeRoleId: this.activeRoleId,
      roleTitle: preset.title,
      activeNormalization: structuredClone(this.activeNormalization),
    };
  }

  updateDraftJd(jdText) {
    const audited = this.auditRawJd(jdText);
    if (!audited.ok) {
      return audited;
    }
    this.activeRoleId = "custom";
    this.activeJdText = String(jdText).trim();
    this.activeNormalization = audited;
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      activeNormalization: structuredClone(this.activeNormalization),
    };
  }

  checkPublishRubric(args = {}) {
    const publisherOrg = String(args.publisherOrg || "").trim();
    if (publisherOrg.length < 2 || publisherOrg.length > 80) {
      return {
        ok: false,
        field: "publisherOrg",
        reason: "Publisher organization name must be between 2 and 80 characters.",
      };
    }
    const expectedVersion = args.expectedVersion;
    if (!Number.isInteger(expectedVersion) || expectedVersion !== this.version) {
      return {
        ok: false,
        field: "expectedVersion",
        reason: `Rubric draft changed since it was read (expectedVersion ${expectedVersion} does not match current version ${this.version}). Read the state again before publishing.`,
      };
    }
    const norm = this.activeNormalization;
    if (!norm || !norm.ok || norm.mustHaveCount + norm.niceToHaveCount === 0) {
      return {
        ok: false,
        field: "jdText",
        reason: "Current JD draft has no verifiable competency criteria to publish.",
      };
    }
    const illegalBarrier = norm.requirements.find(
      (r) => r.priority === "NON_COMPETENCY_BARRIER" && r.weight > 0
    );
    if (illegalBarrier) {
      return {
        ok: false,
        field: "requirements",
        reason: "Cannot certify a rubric where a non-competency barrier carries positive weight.",
      };
    }
    return {
      ok: true,
      publisherOrg,
      roleTitle: norm.roleDetected,
      mustHaveCount: norm.mustHaveCount,
      niceToHaveCount: norm.niceToHaveCount,
      strippedBarrierCount: norm.barrierCount,
      comparabilityJump: `${norm.comparabilityBefore} -> ${norm.comparabilityAfter}`,
    };
  }

  async publishCertifiedRubric(args = {}) {
    const check = this.checkPublishRubric(args);
    if (!check.ok) {
      return check;
    }
    const norm = structuredClone(this.activeNormalization);
    const certNumber = this.certifiedRegistry.length + 1;
    const certId = `FJD-2027-${String(certNumber).padStart(3, "0")}`;
    const digest = await computeSha256Hex({
      certId,
      roleTitle: norm.roleDetected,
      publisherOrg: check.publisherOrg,
      requirements: norm.requirements,
    });
    const record = {
      certId,
      roleId: this.activeRoleId,
      roleTitle: norm.roleDetected,
      department: check.publisherOrg,
      mustHaveCount: norm.mustHaveCount,
      niceToHaveCount: norm.niceToHaveCount,
      strippedBarrierCount: norm.barrierCount,
      comparabilityBefore: norm.comparabilityBefore,
      comparabilityAfter: norm.comparabilityAfter,
      requirements: norm.requirements,
      sha256: digest,
      certifiedBy: check.publisherOrg,
    };
    this.certifiedRegistry.unshift(record);
    this.version += 1;
    return {
      ok: true,
      version: this.version,
      receipt: structuredClone(record),
    };
  }
}
