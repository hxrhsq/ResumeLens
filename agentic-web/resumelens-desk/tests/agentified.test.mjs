// Automated Open Agentic Web tests for ResumeLens Desk (3-agent network, sly_data privacy isolation, PII firewall, and SHA-256 dossiers).
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { ActionRegistry } from "../runtime/actions.js";
import { AgentNetwork, validateNetwork } from "../runtime/kernel.js";
import { buildToolTable, runAgent } from "../runtime/runner.js";
import { TraceBus } from "../runtime/trace.js";
import { StubDocument } from "./stub_document.mjs";
import { StubOption } from "./stub_option.mjs";
import { ScriptedModel } from "./scripted_model.mjs";

const NETWORK_NAME = "resumelens_desk";
const BASE = "http://127.0.0.1:8080";
const CALL_BUDGET = 16000;

globalThis.document = StubDocument.fromHtml(
  await readFile(new URL("../index.html", import.meta.url), "utf8"),
  `${BASE}/`
);
globalThis.Option = StubOption;
const { registerActions } = await import("../site-actions.js");
const { registerActions: registerBridgeActions } = await import("../bridge/bridge-actions.js");
const { AssistantMount } = await import("../site.js");
const { App } = await import("../script.js");

async function loadBundle() {
  const config = JSON.parse(
    await readFile(new URL(`../${NETWORK_NAME}.network.json`, import.meta.url), "utf8")
  );
  const manifest = JSON.parse(
    await readFile(new URL("../agent-manifest.json", import.meta.url), "utf8")
  );
  return { config, manifest, network: new AgentNetwork(config, NETWORK_NAME) };
}

async function createRegistry() {
  const registry = new ActionRegistry();
  await registerActions({
    register: registry.register.bind(registry, { base: BASE, network: NETWORK_NAME }),
  });
  return registry;
}

test("3-agent network validates cleanly, stays within 16k budget, and blocks downstream sly_data", async () => {
  const loaded = await loadBundle();
  const issues = validateNetwork(loaded.network);
  const errors = Array.isArray(issues) ? issues.filter((i) => i.severity === "error") : (issues.errors || []);
  assert.equal(errors.length, 0);

  const registry = await createRegistry();
  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: registry,
    baseOrigin: BASE,
    displayOrigin: new URL(BASE).host,
    trace: new TraceBus(),
    isTop: true,
    frontMan: loaded.network.findFrontMan(),
    history: [],
    confirmWebsiteActions: async () => true,
  };
  const realAgents = loaded.config.tools.filter((t) => !t.toolbox);
  assert.equal(realAgents.length, 3);
  for (const agent of realAgents) {
    const table = await buildToolTable(ctx, agent, [], null);
    const totalChars =
      (agent.instructions || "").length + JSON.stringify(table.openAITools || []).length;
    assert.ok(totalChars <= CALL_BUDGET, `${agent.name} exceeded budget: ${totalChars}`);
  }
});

test("zero raw PII leaks in blind state, quality discrimination rejects halo trap, and PII firewall blocks unsafe labels", async () => {
  const registry = await createRegistry();
  const scope = { base: BASE, network: NETWORK_NAME };
  const catalog = registry.catalog(scope);

  // Read blind state and verify raw candidate PII never leaks into tool output
  const readRef = catalog.find((c) => c.name === "get_workbench_state").ref;
  const readRes = await registry.execute(
    registry.prepare({ kind: "action", action: readRef, arguments: {} }),
    async () => true,
    "test-read"
  );
  const stateJson = JSON.stringify(readRes[0].result);
  assert.ok(!stateJson.includes("minghui.chen@example.com"), "Raw email must stay in local vault");
  assert.ok(!stateJson.includes("138-2233-4455"), "Raw phone must stay in local vault");
  assert.ok(stateJson.includes("[CANDIDATE_1]"), "Blind placeholder expected");
  assert.ok(readRes[0].result.blindEvaluation.overallScore >= 85, "Strong builder should score >=85");

  // Switch to prestige_low_fit_trap and verify quality discrimination rejects low-evidence halo trap
  const selectRef = catalog.find((c) => c.name === "select_audit_preset").ref;
  const trapRes = await registry.execute(
    registry.prepare({
      kind: "action",
      action: selectRef,
      arguments: { candidateId: "prestige_low_fit_trap" },
    }),
    async () => true,
    "test-trap"
  );
  assert.equal(trapRes[0].result.ok, true);
  assert.equal(trapRes[0].result.blindDecision, "REJECT");

  // Switch back to eng_underestimated_62
  const restoreRes = await registry.execute(
    registry.prepare({
      kind: "action",
      action: selectRef,
      arguments: { candidateId: "eng_underestimated_62" },
    }),
    async () => true,
    "test-restore"
  );
  const latestVersion = restoreRes[0].result.version;

  // Egress PII Firewall blocks dossier labels containing raw candidate name or email
  const piiBlockedDialog = AssistantMount.dialogContent({
    action: "seal_blind_dossier",
    origin: BASE,
    effect: "irreversible",
    arguments: {
      dossierLabel: "Dossier for minghui.chen@example.com",
      expectedVersion: latestVersion,
    },
  });
  assert.match(piiBlockedDialog.refusal, /Egress PII Firewall/);

  // Approved anonymous dossier seal writes SHA-256 chain and strips sly_data from model-visible output
  const loaded = await loadBundle();
  const model = new ScriptedModel([
    {
      tool: "website_seal_blind_dossier",
      arguments: { dossierLabel: "Blind-Packet-Alpha", expectedVersion: latestVersion },
    },
    { text: "Sealed Blind-Packet-Alpha." },
  ]);
  const ctx = {
    network: loaded.network,
    manifest: loaded.manifest,
    actions: registry,
    baseOrigin: BASE,
    displayOrigin: new URL(BASE).host,
    trace: new TraceBus(),
    isTop: true,
    frontMan: "dossier_sealer",
    history: [],
    llm: model,
    slyData: {},
    confirmWebsiteActions: async () => true,
  };
  await runAgent(ctx, "dossier_sealer", "Seal Blind-Packet-Alpha", null, []);
  assert.ok(ctx.slyData.vault_receipt_id?.startsWith("RL-BLIND-001:"), "sly_data receipt captured privately in ctx.slyData");
  assert.equal(model.toolResults(1)[0].result.sly_data, undefined, "sly_data stripped before model sees tool result");
  const chainVerify = await App.page.store.verifyDossierChain();
  assert.equal(chainVerify.valid, true);
  assert.equal(chainVerify.count, 1);

  // Bridge shares public read-only benchmark & counterfactual actions
  const bridgeRegistry = new ActionRegistry();
  await registerBridgeActions({
    register: bridgeRegistry.register.bind(bridgeRegistry, scope),
  });
  const bridgeEntries = bridgeRegistry.catalog(scope);
  assert.equal(bridgeEntries.length, 2);
  for (const b of bridgeEntries) {
    assert.equal(b.effect, "read");
    assert.equal(b.availability, "bridge");
  }
});
