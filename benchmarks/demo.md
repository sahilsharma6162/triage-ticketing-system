# Relay demonstration and engineering questions

Use two isolated browser profiles and synthetic tickets. Set up a customer and an agent following the [startup instructions](../README.md). Use the default rules for a lightweight demo or enable the AI profile for actual inference. State which configuration is running.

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

Yes. A crash after inference can trigger another call. Deterministic job IDs reduce duplicate work. A conditional update writes only if the record remains pending. Batch import keys protect database writes. Single-ticket creation does not guarantee client retry deduplication.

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
