# Ticket fixture data card

## Provenance and scope

The internal, partly synthetic benchmark comes from this project. It is separate from the external datasets discussed in experiments. No Kaggle, Tobi Bueck or Bitext input is documented as a source of these DistilBERT weights.

| Revision | Rows | Evidence |
|---|---:|---|
| a810b68 | 25 | Initial evaluation examples |
| 89178fc | 275 | Adds 250 rows and a Gemini-based generator |
| 7dcc9a0 | 1,025 | Replaces the expansion and retains the original 25 title, description and label triples |

The generator requested realistic support messages. Its presence does not prove how every row was produced. The 275- and 1,025-row versions share only 25 exact title, description and category triples. The final file has 1,025 distinct IDs. Only test_1008 lacks a description. The 1,024 usable examples are drawn from five categories. These internal measurements do not estimate performance on actual customer traffic.

Original input SHA-256 `3f118100a9cd97c4a291ded36f61eee7b49436f956ec6391a586dfc22795bec9`.

## Privacy screen

Field inspection found only IDs, categories, titles and descriptions. A pattern screen flagged email-like strings in test_0249 and test_0408, and an address-like expression in test_10. This review does not reproduce the strings. Pattern screening cannot rule out identifying details in free text. Do not treat Gitleaks as a personal-data detector.

## Derived files

Split and fold files use opaque project IDs. The routing mask is a binary decision per test ID in frozen order. It can be linked back to those IDs. Benchmark reports use aggregate statistics, model or dataset identifiers, hashes and short class names. Regression cases are indexed by their order in ml/hybrid_check.py. No reviewer exports belong in Git.

## Owner declaration and licence · 20 December 2026

The owner confirmed authorship or generation of the entire fixture, confirmed that the two email-like strings and the address-like reference are fictional, and explicitly licensed the complete data/test-tickets.json fixture under the [MIT licence](LICENSE). Preserve the copyright and permission notice when redistributing it. This declaration is specific to this fixture. It does not relicense external datasets, model weights or customer feedback.

No verified real personal data was identified. This assessment relies on the owner declaration and a limited pattern screen, not an independent identity audit. Treat contact-like strings as fictional examples and never use them to contact anyone. Keep live customer data and reviewer exports out of the repository.

## Reproduce

Run `python3 checks/data_card.py` for the frozen digest, counts, report checks and any split files present. Use `git log --oneline -- data/test-tickets.json` to inspect source revisions. No text is printed by the check.
