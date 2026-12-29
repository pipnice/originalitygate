# Deploy runbook — OriginalityGate

Target: **Studionet** (RPC `https://studio.genlayer.com/api`, chainId
61999, explorer `explorer-studio.genlayer.com`). Studionet GEN is
simulated test value; state is temporary and may reset.

**No user assets:** deploy from a fresh temporary account funded only via
`sim_fundAccount`. The script keeps that key in `deploy/.temp-account.json`
(gitignored) so reruns reuse the same declared team wallet; never commit
it, never use a wallet holding real funds.

## Run it

```bash
cd deploy
npm install            # genlayer-js, pinned in package.json
node deploy_and_e2e.mjs all      # deploy (if needed) + e2e + readback
node deploy_and_e2e.mjs deploy   # deploy only
node deploy_and_e2e.mjs e2e      # checks + guards + readback only
```

The script is idempotent: it records every tx in `deploy/state.json`,
skips checks already successful, and never blindly resubmits. Fees are
built with `estimateTransactionFees()` and passed as
`{distribution, feeValue}` — required on Studionet. Every tx is waited to
finalization and checked with `isSuccessful(tx)`; finalized alone does
not prove execution.

Note: piping stdout through `tail` can SIGPIPE the script after a tx is
submitted. If that happens, do not rerun the check — wait for that tx
hash to finalize and read the contract back instead.

## E2E coverage

1. `duplicate-exact` — identical text → DUPLICATE, exact-match, no LLM.
2. `derivative-reworded` — same claims/order, minor wording changes →
   judged by validator consensus.
3. `original-url` — new submission is a public URL
   (https://example.com/), fetched onchain.
4. `derivative-partial` — same core reveal, added detail → DERIVATIVE.
5. `original-new-angle` — same household-energy topic, different angle
   and example → ORIGINAL.
6. Guards: empty submission and 6 priors must revert onchain.
7. Readback: `get_check_count`, `get_stats`, `list_checks(0, 10)`.

## After deploying

Record contract address + deploy tx in `README.md`, `SUBMISSION.md` and
the `SNAPSHOT` in `index.html` (records, stats, team wallets,
verification date). If the address stops answering before review,
redeploy with this runbook and update all three.
