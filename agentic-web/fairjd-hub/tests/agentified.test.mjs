// Automated Open Agentic Web tests for FairJD Hub using the real runtime, StubDocument, and ScriptedModel.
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

const NETWORK_NAME = "fairjd_hub";
const BASE = "http://localhost:8081";
const CALL_BUDGET = 16000;

globalThis.document = StubDocument.fromHtml(
  await readFile(new URL("../index.html", import.meta.url), "utf8"),
  `${BASE}/`
);
globalThis.Option = StubOption;
const { registerActions } = await import("../site-actions.js");
const { registerActions: registerBridgeActions } = await import("../bridge/bridge-actions.js");
const { AssistantMount } = await import("../site.js");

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

test("network validates cleanly and stays within 16k prompt+tools budget", async () => {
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
  for (const agent of loaded.config.tools.filter((t) => !t.toolbox)) {
    const table = await buildToolTable(ctx, agent, [], null);
    const totalChars =
      (agent.instructions || "").length + JSON.stringify(table.openAITools || []).length;
    assert.ok(totalChars <= CALL_BUDGET, `${agent.name} exceeded budget: ${totalChars}`);
  }
});

test("read, write, irreversible dialog, stale version refusal, and bridge reads work", async () => {
  const loaded = await loadBundle();
  const registry = await createRegistry();
  const scope = { base: BASE, network: NETWORK_NAME };
  const catalog = registry.catalog(scope);
  assert.deepEqual(
    catalog.map((c) => c.name).sort(),
    loaded.manifest.actions.agentTools.slice().sort()
  );

  // Scripted model calls website_get_hub_state through runAgent
  const model = new ScriptedModel([
    { tool: "website_get_hub_state", arguments: {} },
    { text: "FairJD Hub currently lists 3 certified 0%-barrier job rubrics." },
  ]);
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
    llm: model,
    confirmWebsiteActions: async () => true,
  };
  const reply = await runAgent(ctx, loaded.network.findFrontMan(), "List rubrics", null, []);
  assert.match(reply.text, /3 certified/);

  // Write action switches role template and increments version
  const selectRef = catalog.find((c) => c.name === "select_role_template").ref;
  const writeReceipts = await registry.execute(
    registry.prepare({ kind: "action", action: selectRef, arguments: { roleId: "data_analyst" } }),
    async () => true,
    "test-write"
  );
  assert.equal(writeReceipts[0].status, "succeeded");
  assert.equal(writeReceipts[0].result.ok, true);
  const currentVersion = writeReceipts[0].result.version;

  // Stale expectedVersion refuses cleanly in AssistantMount.reviewDetails and in operation
  const staleDialog = AssistantMount.dialogContent({
    action: "publish_certified_rubric",
    origin: BASE,
    effect: "irreversible",
    arguments: { publisherOrg: "Acme Talent", expectedVersion: currentVersion - 1 },
  });
  assert.ok(staleDialog.refusal);

  // Valid confirmation dialog populates details, and approved execution seals SHA-256 certificate
  const validDialog = AssistantMount.dialogContent({
    action: "publish_certified_rubric",
    origin: BASE,
    effect: "irreversible",
    arguments: { publisherOrg: "Acme Talent", expectedVersion: currentVersion },
  });
  assert.equal(validDialog.refusal, undefined);
  assert.equal(validDialog.details["Publisher Organization"], "Acme Talent");

  const pubRef = catalog.find((c) => c.name === "publish_certified_rubric").ref;
  const declined = await registry.execute(
    registry.prepare({
      kind: "action",
      action: pubRef,
      arguments: { publisherOrg: "Acme Talent", expectedVersion: currentVersion },
    }),
    async () => false,
    "test-decline"
  );
  assert.equal(declined, null);

  const approved = await registry.execute(
    registry.prepare({
      kind: "action",
      action: pubRef,
      arguments: { publisherOrg: "Acme Talent", expectedVersion: currentVersion },
    }),
    async () => true,
    "test-approve"
  );
  assert.equal(approved[0].status, "succeeded");
  assert.equal(approved[0].result.ok, true);
  assert.equal(approved[0].result.receipt.sha256.length, 64);

  // Bridge shares public read-only actions with callerOrigins ["*"]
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
