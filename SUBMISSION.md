# Portal submission — OriginalityGate (Intelligent Contracts)

## Title

OriginalityGate：交稿前先自查的链上原创性闸门

## Description (Chinese, 568 chars — verified by script, ≤1000)

<!-- DESCRIPTION_START -->
OriginalityGate 是一个任何活动、应用或合约都能调用的原创性判定原语：把一条新投稿（文本和/或公开链接）和 1–5 条已有投稿交给它，GenLayer 验证者会抓取链接、比较角度、结构、例子和论证链，必须对同一个结论达成共识——ORIGINAL（有自己的角度和例子，同题不算抄）、DERIVATIVE（换了措辞但核心角度和例子是别人的）、DUPLICATE（实质同一条）、CANNOT_TELL（内容读不到就诚实说判不了）。我自己在创作者比赛里三次被 Originality 扣分，不是因为抄，而是评分器拿我的结构和全场比，我交稿前根本没法自查；活动方也一样，重复和改写漏过去、老实投稿被误伤，还没法审计。原创性这种主观判断正是智能合约该做的事：抓证据、讲道理、让独立验证者公开达成一致。几个经得起真测的设计：完全相同的投稿在进大模型之前就被确定性判为 DUPLICATE；链接打不开不会卡死交易，只会降级为 CANNOT_TELL；共识只比对结论标签，相似度分数和理由存链上供人审计，不强迫验证者措辞一致；白名单之外的标签永远不会被写上链。空投稿、零条对照、超过五条对照、超长文本、非法链接都会明确报错。不托管资金、不发奖、没有申诉队列，它只做一件事：让每个活动都能复用同一个公开可审计的原创性闸门，而不是各做各的黑箱。
<!-- DESCRIPTION_END -->

## Links

- Contract address (Studionet): 0x2170Cf50cAAC319eDD18bf1B0FF5B2865647CA5e
  https://explorer-studio.genlayer.com/address/0x2170Cf50cAAC319eDD18bf1B0FF5B2865647CA5e
- Deploy tx: 0xf66401c0195c7d296007768e23575b860fe1a72ec503cb774814220a80e29f97
  https://explorer-studio.genlayer.com/tx/0xf66401c0195c7d296007768e23575b860fe1a72ec503cb774814220a80e29f97
- Repository: https://github.com/pipnice/originalitygate
- Website / demo: https://pipnice.github.io/originalitygate/
- Demo post: TBD

## Demo post draft (Chinese, @pipibwin)

```
我被 Originality 扣过三次分。不是抄，是评分器拿我的结构跟全场比，交稿前我根本没地方自查。

所以我做了 OriginalityGate：把新投稿和已有投稿一起交给 GenLayer，验证者抓链接、比角度结构和例子，必须对 ORIGINAL / DERIVATIVE / DUPLICATE 达成共识。

演示里我故意交了一条一字不改的、一条换皮改写的、一条同题但角度完全不同的——前两条被拦，第三条放行。同题不算抄，这点我很坚持。

@GenLayer 你们交稿前会先自查原创性吗，还是交了再听天由命？
```

## Studionet end-to-end verification (2026-12-28)

Fresh temporary accounts funded via `sim_fundAccount`; no user assets.
Studionet state is temporary and may reset. Full machine-readable record:
`deploy/state.json`.

- Deployer (team wallet): 0xCF32857386C32a4048aD2817c639856b2C53F019
- E2E runner (team wallet): 0xC9DaD9e14d41CB7e0B139EDB6aA4a2AD545832d5
- Deploy: 0xf66401c0195c7d296007768e23575b860fe1a72ec503cb774814220a80e29f97
  → finalized, isSuccessful true, contract
  0x2170Cf50cAAC319eDD18bf1B0FF5B2865647CA5e
- check `duplicate-exact`: 0x57597b8e24b36d0841dcaac158ea02d7851121086a6232aeae6ae8a48e566684 → DUPLICATE (similarity 100, exact-match)
- check `derivative-reworded`: 0xe51c7a2578b79fedd7fc926c364de898c219b659f2110a83e449fec843adb0ed → DUPLICATE (similarity 97, validator-consensus)
- check `original-url`: 0x88a003104a9725d09df477673102e13cf6b2542ca6456ab1877859b01d4f69d0 → ORIGINAL (similarity 2, validator-consensus)
- check `original-new-angle`: 0x051756aef4fef759b59ae3e99de7da590c0d04f90d5e92c06dda2133583a8115 → ORIGINAL (similarity 22, validator-consensus)
- check `derivative-partial`: 0xfafc2df71add5ecf599031e9479900fe21c3280eed0b96481902f532778839e3 → DERIVATIVE (similarity 73, validator-consensus)
- `guard-empty`: 0x26e9557463398066902d7e8ab79e312d7ac9058456a9969239ca22a86f400b1a → reverted onchain as designed
- `guard-too-many-priors`: 0xab9ddf20331943909421695e07975fab184983a8a3cb02e9affefdd44013c019 → reverted onchain as designed
- Readback: get_check_count=5, get_stats={"total": 5, "ORIGINAL": 2, "DERIVATIVE": 1, "DUPLICATE": 2, "CANNOT_TELL": 0}

## Checks before submitting

- [ ] genvm-lint passed (3 checks + validation) — 2026-12-28
- [ ] Frontend single file, inline CSS/JS, zero local imports;
      screenshot + console checked from file:// and static serving
- [ ] Repository created and pushed (not done yet — local only)
- [ ] Website published and opened logged-out (not done yet)
- [ ] Demo post approved by owner, published, read back (not done yet)
- [ ] Portal form: title/description above, proof links filled,
      tags picked from the form's real list (do not invent tag names)
- [ ] Submit once, then read back status; do not resubmit blindly

## Notes

- Tags suggestion: pick from the Portal list at submission time —
  main tag around AI/agents or developer tools if offered; sub-tags
  around source verification / content if offered. Verify exact names
  in the form.
- All checks currently on the contract are seed samples from the team
  wallets above; they are not external usage and must not be claimed
  as such in any milestone report.

## 雷同自查修正（2026-12-28）
定位拉开：本项是「活动方/应用可调用的判定原语」，用户是主办方与交稿前创作者，流程是新稿+1-5条对照稿→相似度与标签，区别于 ReceiptCheck（单条说法对来源）、HonestReviews（评论信号审计）。演示帖须带真实试用入口邀请。
