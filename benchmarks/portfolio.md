# Triage portfolio copy

## GitHub description

ML-first ticket triage with DistilBERT, confidence-based routing and Qwen3:4B-assisted human review. Built with React, Express, PostgreSQL, Redis, BullMQ and FastAPI.

## LinkedIn project description

I built Triage to answer a practical question. When should a support system ask a person to decide?

DistilBERT handles routine requests. Cases below the confidence threshold and selected out-of-scope requests go to a staff queue. Qwen3:4B suggests a category. An agent confirms or corrects it, and the customer sees the update through Socket.IO.

On 195 screened, partly synthetic tickets, automatic routing reached 94.64% accuracy at 86.15% coverage. Across all 195, DistilBERT alone scored 90.77%, compared with 89.23% for the hybrid suggestions. That comparison is why I kept the LLM advisory. Independent human outcomes are still pending.

The hardest engineering problem was keeping feedback reliable during retries and live updates. I tested cancellation, conflicting edits and the path from a staff correction to a customer update using Docker and Playwright.

[Evaluation](hybrid.md) · [Screenshots](../docs/screenshots/after/) · [Recording script](demo.md)
