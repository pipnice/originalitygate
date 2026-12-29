# OriginalityGate

**Same topic is fine. Same submission is not.**

An intelligent-contract primitive for GenLayer that judges whether a new
creator submission is genuinely original work or a repeat of a prior one.
Any campaign, app or contract can call it before accepting an entry;
creators can self-check before they submit and lose points.

- Contract (Studionet): `0x2170Cf50cAAC319eDD18bf1B0FF5B2865647CA5e`
  — https://explorer-studio.genlayer.com/address/0x2170Cf50cAAC319eDD18bf1B0FF5B2865647CA5e
- Deploy tx: `0xf66401c0195c7d296007768e23575b860fe1a72ec503cb774814220a80e29f97`
  (finalized, `isSuccessful: true`)
- Frontend: https://pipnice.github.io/originalitygate/ — one file
  (`index.html`), everything inline, no imports that can 404.
- Repository: https://github.com/pipnice/originalitygate
- Demo video: `originalitygate-demo-v2.mp4` (27.8s, English voiceover,
  bottom subtitles).

Studionet GEN is simulated test value and its state is temporary / may
reset. No real wallet or user assets were used: deployment and e2e ran
from fresh temporary accounts funded via `sim_fundAccount`.

## The problem

Originality scoring in creator campaigns is a black box. Entrants lose
points because a scorer compared their structure against the whole field
— with no way to check beforehand. Organizers get the mirror problem:
duplicates and paraphrases slip through, honest entries get flagged, and
nobody can audit the decision. The builder of this contract has
personally lost Originality points three times that way.

Originality is a subjective judgement over fetched evidence — exactly
what intelligent contracts exist for. OriginalityGate makes it a reusable
public gate instead of every campaign building its own black box.

## Try it in one minute

1. Open `index.html`.
2. Paste the entry you are about to submit (or its URL) on the left.
3. Paste 1–5 prior entries it might resemble on the right.
4. **Preview locally** — instant exact-repeat catch + word-overlap meter.
5. **Copy onchain check() call** — the binding verdict comes from the
   contract: validators fetch the URLs, judge angle / structure /
   examples (not just wording), and must agree on the label.

## Primitive API

```python
check(new_text: str, new_url: str, priors_json: str) -> str
    # priors_json: JSON array of {"text": ..., "url": ...}, 1-5 items,
    # either field may be empty but not both.
    # Returns one of: ORIGINAL | DERIVATIVE | DUPLICATE | CANNOT_TELL
    # and stores the full record.

get_check(check_id)      -> JSON record: verdict, similarity (0-100),
                            matched_prior, reason, shared_elements,
                            method, inputs, checker, timestamp
list_checks(offset, n)   -> JSON array of records (n capped at 50)
get_check_count()        -> total checks run
get_stats()              -> {"total":…, "ORIGINAL":…, "DERIVATIVE":…,
                             "DUPLICATE":…, "CANNOT_TELL":…}
```

Verdicts:

| Label | Meaning |
|---|---|
| `ORIGINAL` | Own angle, structure and examples. Same topic/product/event is **not** copying. |
| `DERIVATIVE` | Reuses a prior's core angle, structure, examples or argument chain, even reworded or translated. |
| `DUPLICATE` | Substantially the same content, or an exact repeat. |
| `CANNOT_TELL` | Not enough readable content (empty, unfetchable, login wall) to judge honestly. |

Design choices that matter under real testing:

- **Consensus on the label only.** Similarity score, reason and
  shared-elements come from the leader and are stored for humans to
  audit; validators independently re-fetch and re-judge, and agree only
  on the verdict. Forcing identical reasoning text would make honest
  consensus impossible.
- **Exact repeats never reach the LLM.** Normalised-text equality or the
  same URL is recorded as `DUPLICATE` deterministically
  (`method: "exact-match"`).
- **Dead links degrade, never brick.** A fetch failure is shown to the
  judge inline; with too little readable content the verdict is
  `CANNOT_TELL`, not a stuck transaction.
- **Whitelist or nothing.** Any label outside the four verdicts coming
  back from the model is stored as `CANNOT_TELL`, never written through.
- **Guards:** empty submission, zero priors, >5 priors, malformed
  `priors_json`, text >4000 chars, URL >500 chars / non-http(s) /
  whitespace in URL — all revert with a named error.
- **Prompt-injection aware:** submission content is fenced as untrusted
  data; instructions inside an entry telling the judge what to verdict
  are explicitly ignored.
- No funds held, nobody paid, no appeal queue, no settlement. One gate.

## Who integrates this

- **Campaign organizers** (Rally/Portal-style): gate entries at
  submission time; publish the check record instead of a black-box score.
- **Creators**: self-check against the field's obvious angles before
  burning an attempt.
- **Other contracts/apps**: read `get_check` / `get_stats` as a public
  originality oracle for bounties, grants and content registries.

## Usage proof (for milestone-style reporting)

- Public, no-login counters: `get_stats()` and `list_checks(0, 10)` on
  the contract above; the frontend shows the same snapshot with the
  verification date and links straight to the explorer.
- Declared team wallets (excluded from any usage claim):
  deployer `0xCF32857386C32a4048aD2817c639856b2C53F019`,
  e2e runner `0xC9DaD9e14d41CB7e0B139EDB6aA4a2AD545832d5`.
  All checks currently on the contract are ours (seed samples) and are
  **not** claimed as external usage.
- Real usage will be counted only from non-team wallets, in a stated
  time window, with explorer links per check.

## Verify it yourself

```bash
# Lint (passes: 3 checks + validation)
pip install "genvm-linter>=0.11.0"
genvm-lint check contracts/originalitygate.py

# Direct-mode tests (guards, exact-match, mocked verdicts)
pip install genlayer-test pytest
pytest tests/ -v

# Redeploy + e2e on Studionet (fresh temp account, simulated funds)
cd deploy && npm install && node deploy_and_e2e.mjs all
```

E2E evidence: see `SUBMISSION.md` and `deploy/state.json` for every tx.

## Limitations, honestly

- Similarity score and reason are leader-produced; only the label is
  consensus. Treat the score as guidance, the label as the verdict.
- Fetched pages are truncated (4000 chars each) and login-walled or
  JS-heavy pages may read as `CANNOT_TELL`.
- Studionet state is temporary; if the address stops answering,
  redeploy with `deploy/deploy_and_e2e.mjs` and update the address here.
- This judges similarity to the priors you supply — it cannot know about
  entries nobody passed in. Campaigns should pass the closest priors.
