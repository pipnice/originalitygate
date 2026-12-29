"""Direct-mode tests (no server): guards, exact-match, mocked web/LLM.

Run:  pip install genlayer-test pytest && pytest tests/ -v
(from the project root, so CONTRACT resolves)

The judgement prompt contains the distinctive phrase "impartial
originality judge"; the LLM mock keys on it.
"""
import json

CONTRACT = "contracts/originalitygate.py"

PRIOR = ("I tracked my electricity bill for a month and the kettle was "
         "the real culprit, not the fridge. Morning tea cost more than "
         "the router running all night.")


def _priors(*items):
    return json.dumps([{"text": t, "url": u} for t, u in items])


def _mock(direct_vm, verdict, similarity=10, matched=-1,
          reason="Different angle.", shared=""):
    direct_vm.mock_llm(
        r".*impartial originality judge.*",
        json.dumps({"verdict": verdict, "similarity": similarity,
                    "matched_prior": matched, "reason": reason,
                    "shared_elements": shared}))


def test_empty_submission_rejected(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("needs text and/or a url"):
        contract.check("", "", _priors((PRIOR, "")))
    with direct_vm.expect_revert("needs text and/or a url"):
        contract.check("   ", "", _priors((PRIOR, "")))


def test_prior_count_guards(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("at least one prior"):
        contract.check("A brand new take on home energy.", "", "[]")
    six = _priors(*[(f"prior number {i} with some text", "") for i in range(6)])
    with direct_vm.expect_revert("at most 5 prior"):
        contract.check("A brand new take on home energy.", "", six)
    with direct_vm.expect_revert("must be a JSON array"):
        contract.check("A brand new take on home energy.", "", "not json")
    with direct_vm.expect_revert("needs text and/or a url"):
        contract.check("A brand new take on home energy.", "",
                       _priors(("", "")))


def test_length_and_url_guards(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    with direct_vm.expect_revert("text too long"):
        contract.check("x" * 4001, "", _priors((PRIOR, "")))
    with direct_vm.expect_revert("url must start with"):
        contract.check("", "ftp://example.com/post", _priors((PRIOR, "")))
    with direct_vm.expect_revert("url must not contain whitespace"):
        contract.check("", "https://example.com/a b", _priors((PRIOR, "")))


def test_exact_text_repeat_is_duplicate_without_llm(
        direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    # No LLM/web mock registered: exact match must not need either.
    verdict = contract.check(PRIOR.upper(), "", _priors((PRIOR, "")))
    assert verdict == "DUPLICATE"
    record = json.loads(contract.get_check(0))
    assert record["similarity"] == 100
    assert record["matched_prior"] == 0
    assert record["method"] == "exact-match"


def test_exact_url_repeat_is_duplicate(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    verdict = contract.check("", "https://example.com/post-1",
                             _priors(("", "https://example.com/post-1")))
    assert verdict == "DUPLICATE"


def test_original_verdict_stored(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    _mock(direct_vm, "ORIGINAL", similarity=18, matched=0,
          reason="Same topic, different example and structure.")
    verdict = contract.check(
        "My landlord banned space heaters, so I measured which room "
        "actually loses heat first. It was the bathroom, every time.",
        "", _priors((PRIOR, "")))
    assert verdict == "ORIGINAL"
    record = json.loads(contract.get_check(0))
    assert record["method"] == "validator-consensus"
    assert record["similarity"] == 18
    assert int(contract.get_check_count()) == 1
    assert len(json.loads(contract.list_checks(0, 10))) == 1
    stats = json.loads(contract.get_stats())
    assert stats == {"total": 1, "ORIGINAL": 1, "DERIVATIVE": 0,
                     "DUPLICATE": 0, "CANNOT_TELL": 0}


def test_derivative_and_score_clamping(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    _mock(direct_vm, "DERIVATIVE", similarity=140, matched=0,
          reason="Same kettle example, reworded.",
          shared="kettle vs fridge example")
    verdict = contract.check(
        "After a month of watching my power bill, the kettle turned out "
        "to be the villain, not the fridge. Tea in the morning beat the "
        "router's whole night.",
        "", _priors((PRIOR, "")))
    assert verdict == "DERIVATIVE"
    record = json.loads(contract.get_check(0))
    assert record["similarity"] == 100  # clamped from 140
    assert record["shared_elements"] == "kettle vs fridge example"


def test_non_whitelist_label_becomes_cannot_tell(
        direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    _mock(direct_vm, "PROBABLY_FINE", similarity=50, matched=0)
    verdict = contract.check("Something new entirely about bicycles.",
                             "", _priors((PRIOR, "")))
    assert verdict == "CANNOT_TELL"


def test_url_submission_fetched(direct_vm, direct_deploy, direct_alice):
    contract = direct_deploy(CONTRACT)
    direct_vm.sender = direct_alice
    direct_vm.mock_web(r".*example\.com/new-post.*",
                       {"status": 200,
                        "body": "A field guide to repairing bicycle chains."})
    _mock(direct_vm, "ORIGINAL", similarity=5, matched=-1)
    verdict = contract.check("", "https://example.com/new-post",
                             _priors((PRIOR, "")))
    assert verdict == "ORIGINAL"
