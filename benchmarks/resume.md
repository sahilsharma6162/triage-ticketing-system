# Resume draft · Smart Ticket Triage

- Built a hybrid DistilBERT + Qwen3:4B classifier with confidence-based routing and human review. Automatically routed 168 of 195 screened, partly synthetic tickets (86.15% coverage), matching 159 of 168 labels (94.64% accuracy on automated decisions).
- Implemented asynchronous ticket processing with Express, PostgreSQL, BullMQ and Redis. Tested concurrent retries, recovery after database read failures and role-based access in GitHub Actions.
- Built a React and TypeScript dashboard with Socket.IO updates, SLA escalation and an audit trail for agent corrections.

[Evaluation evidence](hybrid-screened.json) · [Reliability tests](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50327603432)

The classifier figures concern a screened subset of a repository fixture. Leave deployment, production usage and final human accuracy out of the resume until independently measured.
