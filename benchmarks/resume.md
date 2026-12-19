# Resume draft · Smart Ticket Triage

## Current candidate

- Built ML-first triage with confidence-based routing and Qwen3:4B-assisted human review. On 300 partly synthetic test tickets, automatically routed 264 with 94.32% (91.42%–96.99%) accuracy at 88.00% (83.89%–91.88%) coverage (95% intervals).
- Grouped duplicate templates before splitting and fine-tuned DistilBERT across five categories. Measured 90.33% (86.39%–93.75%) accuracy on 300 held-out tickets (95% interval).

[Evaluation record](five/README.md). Choose one result for a short resume. The candidate was evaluated offline.

## Earlier evaluation

- Built ML-first ticket triage with DistilBERT, confidence-based routing and Qwen3:4B-assisted human review. Automatic routing achieved 94.64% accuracy at 86.15% coverage on 195 screened, partly synthetic tickets.
- Compared predictions across all 195 tickets. DistilBERT achieved 90.77% accuracy versus 89.23% for hybrid suggestions, informing the decision to require staff confirmation for LLM output.
- Implemented asynchronous ticket processing with Express, PostgreSQL, BullMQ and Redis. Accepted 100/100 synthetic submissions at 163.74 ms p95 in a 100-virtual-user k6 burst on a Linux CI runner.
- Built a React and TypeScript dashboard with Socket.IO updates, SLA escalation and an audit trail for agent corrections.

[Submission benchmark](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50459157852/job/155694488676) · [Evaluation evidence](hybrid-screened.json) · [Reliability tests](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50327603432)

The classifier figures concern a screened subset of a repository fixture. Leave deployment, production usage and final human accuracy out of the resume until independently measured.
