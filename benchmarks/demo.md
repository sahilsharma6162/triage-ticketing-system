# Triage demonstration and engineering questions

Open [the labelled desk](http://127.0.0.1:3000/?demo=synthetic) in two isolated browser profiles. Use synthetic tickets only. Set up a customer and an agent following the [startup instructions](../README.md). Use the default rules for a lightweight demo or enable the AI profile for actual inference. State which configuration is running.

[One-page recording checklist](recording.md)

## Recording setup

Use a fresh clone and a free loopback port 3000. In one terminal start an isolated demo. The default path uses local rules. Keep the generated account passwords off camera. No real customer or agent account is needed.

```sh
export COMPOSE_PROJECT_NAME="relaydemo$(openssl rand -hex 6)"
export GEMINI_API_KEY='' AI_URL=''
sh scripts/demo.sh
curl -fsS --retry 30 --retry-all-errors --retry-delay 2 http://127.0.0.1:3000/ready
```

For the ML walkthrough, run the following in that terminal before seeding. Skip this block for rules. Verify the AI profile is running before attributing predictions to either model.

```sh
sh scripts/fetch-model.sh
export AI_URL=http://ml:8000
docker compose --profile ai up --build -d ml ollama
docker compose exec ollama ollama pull qwen3:4b
docker compose --profile ai up -d worker
docker compose exec -T worker node -e "fetch('http://ml:8000/health').then(r=>r.json()).then(console.log)"
```

Run `node scripts/seed-demo.js` once. It creates two disposable accounts, promotes only the newly registered agent and submits six synthetic tickets. Check the provider column. If it reports a failed prediction, inspect the worker before recording. Open separate customer and agent browser profiles. After recording, `docker compose --profile ai stop` stops only this project and preserves its volumes.

## Live walkthrough

1. **Show fast acceptance.** Open the browser network panel and submit a duplicate invoice request. The API returns 202 after saving a pending row. Its duration measures acceptance. The time until a category appears includes queueing, inference and notification delivery.
2. **Show human review.** Submit “Missing parcel” with “My invoice was paid but the package never arrived.” The shipping phrase prevents the billing keyword from silently deciding the queue. The offline path proposes a review category. The AI path asks Qwen for a suggestion and requires review.
3. **Close the loop.** In the agent profile search for the subject, confirm a category and urgency, and move the ticket to in progress. Expand Agent activity. The customer session receives a change notice and reloads its authorized data.
4. **Demonstrate the separate incident model.** In the staff estimator enter 17 affected customers, 12 minutes of downtime, a 3% error rate and three explicit No responses. Repeat with security incident set to Yes. The guardrail requests immediate review and leaves the ticket unchanged.
5. **Show evidence.** Open the [grouped evaluation](generalization.md), [load tests](README.md) and [browser run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50325405845). Explain the evaluation populations before quoting percentages.

## Design questions

**What if the process stops between inserting the ticket and publishing a Redis job?**

The pending record stays in PostgreSQL. The dispatcher periodically checks for pending IDs. After recovery it can enqueue them again. Redis contains the ID, and the worker reads the ticket when needed.

**Can classification happen twice?**

Yes. A crash after inference can trigger another call. Deterministic job IDs reduce duplicate work. A conditional update writes only if the record remains pending. Batch import keys protect database writes. Single-ticket retries reuse a customer-scoped Idempotency-Key while the same draft stays open.

**What if two agents edit the same ticket?**

Both requests include the version displayed to the agent. One succeeds and increments the version. A stale write returns 409. The agent must inspect the newer record before retrying. Changes and audit records share a database statement.

**Why use Qwen if DistilBERT already performs well?**

The trained checkpoint has five labels. It cannot directly select shipping, returns or privacy. A confidence score alone cannot identify all out-of-scope requests. A phrase check and uncertainty threshold can send a case to Qwen, whose proposed label still requires review. Unusual wording may bypass the phrase check.

**Why reject a larger training dataset?**

In the Kaggle text experiment the grouped macro F1 failed to beat a shuffled-label control. A separate incident dataset had predictive signal for structured measurements. The staff estimator uses that input contract and is evaluated on companies excluded from training.

**Which performance number measures what the user experiences?**

Submission p95 measures when the client gets an acknowledgment. Model timing covers an inference request. End-to-end time also includes dispatcher polling, queue backlog, retries and UI refresh. Those measurements are distinct.

## Limits to state openly

- Five supervised categories and eight review choices.
- Text urgency uses rules. The trained incident estimator requires six explicit fields.
- The fixture includes generated examples. Regression scenarios are authored checks.
- A shared-session k6 burst does not establish sustained production capacity.
- AWS deployment files are prepared only. The tested system runs in Docker Compose.

## Two-minute thirty-second recording script

**0:00–0:20 · Customer and agent windows.** “A customer needs help with an invoice. I’ll show what happens from the moment they submit the request until an agent checks a decision.” Show the AI service health and name the active profile.

**0:20–0:50 · Customer window.** Submit “Extra charge” with “My card was billed twice for this month.” “The API stores the ticket before returning 202. Redis carries the ticket ID, and a BullMQ worker loads the text from PostgreSQL. That lets the customer continue while the classifier runs.” Show the actual route and confidence. If deferred, explain the observed reason.

**0:50–1:20 · Review path.** Show the seeded “Suggestion” ticket after confirming the AI profile and route as described in the checklist. “This request did not meet the automatic confidence threshold. Qwen suggests a category. A person decides.” If the actual route differs, narrate the observed route instead.

**1:20–1:55 · Agent window.** Check the request against the suggestion. Demonstrate correcting a selection to Feature Request and confirm urgency. If Qwen already suggested the right label, describe this as a correction to a staged input. Show the five-second Undo window, then wait for confirmation before changing status. “I can check the suggestion against what the customer wrote. The system records who decided, the prior category and the ticket version.” Return to Queue, reopen the ticket, expand activity and move the case to in progress.

**1:55–2:15 · Both windows.** “The customer view changed without a manual refresh. Socket.IO signals an update, then each dashboard fetches the tickets that user is allowed to see.” Show the queue summary and the customer view.

**2:15–2:30 · Analytics.** Open Analytics and distinguish the live counts from the offline evaluation. “On a screened set of 195 partly synthetic tickets, 168 were automatically routed. Of those, 159 matched their labels. The other 27 went to review. We still need real review outcomes to measure the whole workflow.”
