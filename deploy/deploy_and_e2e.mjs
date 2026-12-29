// Studionet deploy + e2e for OriginalityGate. Fresh temp account, funded
// only via sim_fundAccount; key lives in deploy/.temp-account.json
// (gitignored, never committed, simulated value only).
// Usage: node deploy_and_e2e.mjs [deploy|e2e|all]
import { createClient, createAccount, generatePrivateKey, chains, isSuccessful } from "genlayer-js";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");
const statePath = join(here, "state.json");
const keyPath = join(here, ".temp-account.json");
const RPC = "https://studio.genlayer.com/api";

const state = existsSync(statePath)
  ? JSON.parse(readFileSync(statePath, "utf8"))
  : { checks: [], guards: [] };
const save = () => writeFileSync(statePath, JSON.stringify(state, null, 2));

let account;
const savedKey = existsSync(keyPath)
  ? JSON.parse(readFileSync(keyPath, "utf8")).privateKey : null;
if (savedKey) {
  account = createAccount(savedKey);
} else {
  const privateKey = generatePrivateKey();
  writeFileSync(keyPath, JSON.stringify({ privateKey }));
  account = createAccount(privateKey);
}
state.tempAccount = account.address;
console.log("temp account:", account.address);

const client = createClient({ chain: chains.studionet, account });

async function fund() {
  const res = await fetch(RPC, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0", id: 1, method: "sim_fundAccount",
      params: [account.address, 100000000000000000000],
    }),
  });
  console.log("fund:", JSON.stringify(await res.json()).slice(0, 200));
}

async function fees() {
  const est = await client.estimateTransactionFees();
  return { distribution: est.distribution, feeValue: est.feeValue };
}

async function waitTx(hash, label) {
  console.log(label, "tx:", hash);
  const tx = await client.waitForTransactionReceipt({
    hash, waitUntil: "finalized", interval: 3000, retries: 200,
  });
  const ok = isSuccessful(tx);
  console.log(label, "finalized, isSuccessful:", ok,
    "status:", tx.statusName ?? tx.status,
    "result:", tx.resultName ?? tx.result ?? "");
  return { tx, ok };
}

async function deploy() {
  if (state.contractAddress) {
    console.log("already deployed:", state.contractAddress);
    return;
  }
  await fund();
  const code = readFileSync(join(root, "contracts/originalitygate.py"), "utf8");
  const hash = await client.deployContract({ code, args: [], fees: await fees() });
  state.deployTx = hash; save();
  const { tx, ok } = await waitTx(hash, "deploy");
  state.deploySuccessful = ok;
  const addr = tx.recipient ?? tx.to ?? tx.data?.contractAddress ??
    tx.txDataDecoded?.contractAddress ?? null;
  console.log("tx keys:", Object.keys(tx).join(","));
  console.log("recipient:", tx.recipient, "to:", tx.to);
  if (!addr) {
    writeFileSync(join(here, "deploy-tx.json"),
      JSON.stringify(tx, (k, v) => (typeof v === "bigint" ? v.toString() : v), 2));
    throw new Error("contract address not found on tx; see deploy-tx.json");
  }
  state.contractAddress = addr; save();
  console.log("contract:", addr);
}

const PRIOR_KETTLE =
  "I tracked my electricity bill for a month and the kettle was the real " +
  "culprit, not the fridge. Morning tea cost more than the router " +
  "running all night, and the washing machine barely showed up.";

const SAMPLES = [
  {
    name: "duplicate-exact",
    new_text: PRIOR_KETTLE,
    new_url: "",
    priors: [{ text: PRIOR_KETTLE, url: "" }],
  },
  {
    name: "derivative-reworded",
    new_text:
      "After a month of watching my power bill, the kettle turned out to " +
      "be the villain, not the fridge. Tea in the morning cost me more " +
      "than the router running through the whole night, while the " +
      "washing machine hardly registered.",
    new_url: "",
    priors: [{ text: PRIOR_KETTLE, url: "" }],
  },
  {
    name: "original-url",
    new_text: "",
    new_url: "https://example.com/",
    priors: [{ text: PRIOR_KETTLE, url: "" }],
  },
  {
    name: "derivative-partial",
    new_text:
      "Everyone in my building blames the fridge for high power bills, " +
      "so I bought a plug meter to settle it. The fridge was innocent. " +
      "The kettle, boiled six times a day for one cup at a time, was " +
      "the expensive habit. My fix was boring: a thermos flask, filled " +
      "once in the morning. Bill dropped, tea stayed hot, argument over.",
    new_url: "",
    priors: [{ text: PRIOR_KETTLE, url: "" }],
  },
  {
    name: "original-new-angle",
    new_text:
      "My landlord banned space heaters, so I measured which room loses " +
      "heat first on cold nights. It was the bathroom every single time, " +
      "because the extractor fan never actually seals shut.",
    new_url: "",
    priors: [{ text: PRIOR_KETTLE, url: "" }],
  },
];

async function runCheck(sample) {
  const hash = await client.writeContract({
    address: state.contractAddress,
    functionName: "check",
    args: [sample.new_text, sample.new_url, JSON.stringify(sample.priors)],
    fees: await fees(),
  });
  const { ok } = await waitTx(hash, sample.name);
  return { name: sample.name, tx: hash, successful: ok };
}

async function e2e() {
  if (!state.contractAddress) throw new Error("deploy first");
  await fund();
  for (const sample of SAMPLES) {
    if (state.checks.some((c) => c.name === sample.name && c.successful)) {
      console.log("skip done:", sample.name);
      continue;
    }
    const r = await runCheck(sample);
    state.checks = state.checks.filter((c) => c.name !== sample.name);
    state.checks.push(r); save();
  }
  // Guard reverts: empty submission, too many priors.
  const guards = [
    { name: "guard-empty", args: ["", "", JSON.stringify([{ text: PRIOR_KETTLE, url: "" }])] },
    {
      name: "guard-too-many-priors",
      args: ["A fresh take on home energy.", "",
        JSON.stringify(Array.from({ length: 6 }, (_, i) =>
          ({ text: `prior number ${i} with some text`, url: "" })))],
    },
  ];
  for (const g of guards) {
    if (state.guards.some((x) => x.name === g.name)) continue;
    try {
      const hash = await client.writeContract({
        address: state.contractAddress, functionName: "check",
        args: g.args, fees: await fees(),
      });
      const { ok } = await waitTx(hash, g.name);
      state.guards.push({ name: g.name, tx: hash, successful: ok,
        note: ok ? "UNEXPECTED: guard did not revert" : "reverted onchain" });
    } catch (e) {
      state.guards.push({ name: g.name, tx: null, successful: false,
        note: "rejected before/at submission: " + String(e.message ?? e).slice(0, 300) });
      console.log(g.name, "rejected:", String(e.message ?? e).slice(0, 200));
    }
    save();
  }
  // Read back records + stats.
  const count = await client.readContract({
    address: state.contractAddress, functionName: "get_check_count", args: [],
  });
  const stats = await client.readContract({
    address: state.contractAddress, functionName: "get_stats", args: [],
  });
  const list = await client.readContract({
    address: state.contractAddress, functionName: "list_checks", args: [0, 10],
  });
  state.readback = {
    count: String(count), stats: JSON.parse(String(stats)),
    records: JSON.parse(String(list)),
  };
  save();
  console.log("count:", String(count), "stats:", String(stats));
  for (const r of state.readback.records) {
    console.log(r.id, r.verdict, r.similarity, r.method, "-", r.reason);
  }
}

const phase = process.argv[2] ?? "all";
if (phase === "deploy" || phase === "all") await deploy();
if (phase === "e2e" || phase === "all") await e2e();
save();
console.log("done. state:", statePath);
