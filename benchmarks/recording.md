# Triage recording checklist · 150 seconds

## Before recording

- [ ] In an isolated checkout, follow [Recording setup](demo.md#recording-setup) including the ML block, then run `node scripts/seed-demo.js` once. Confirm both health flags and the provider column. Use the supplied disposable accounts off camera.
- [ ] To start fresh without deleting data, stop the old demo in its original terminal with `docker compose --profile ai stop`. Repeat setup with a new random Compose project name and a free port 3000. Old volumes remain. Do not run a volume purge.
- [ ] Open two separate browser profiles at [the labelled desk](http://127.0.0.1:3000/?demo=synthetic). Sign in as customer and agent. Confirm **Synthetic demo data** appears on both and the agent shows Live updates.
- [ ] Hide terminals, .env, tokens, network headers, personal tabs, bookmarks, notifications and other projects. Record only the two windows. Never show independent reviewer data.
- [ ] Rehearse the seeded **Suggestion** ticket. Confirm the provider is qwen-review. “I would like a dark theme for the dashboard.” has no review-rule phrase. With DistilBERT loaded and the default gate, deferral here indicates insufficient confidence. Never quote a hidden confidence value. If it routes automatically, describe the observed result and use a shipping ticket to show policy-based review instead.

## Scene cues

| Time | Screen and narration |
|---|---|
| 0:00–0:20 | Customer and agent side by side. “The API saves a ticket first. A worker classifies it while the customer continues.” |
| 0:20–0:50 | Submit **Extra charge** with “My card was billed twice for this month.” Open the matching agent row. “Here is the actual category, score and routing decision.” Name DistilBERT only if confirmed. |
| 0:50–1:20 | Open the agent’s Review tab and find **Suggestion**. “An uncertain prediction goes to a person. Qwen offers a suggestion. The agent decides.” |
| 1:20–1:55 | Check the message and choose a category. If the suggestion is already right, deliberately stage an incorrect dropdown choice, explain that it is a demo edit, then correct it before saving. Show Undo, reconfirm, wait for the save, return to Queue, search for the same subject and open Agent activity. |
| 1:55–2:15 | Set the ticket in progress. “Socket.IO signals the change and the customer sees the updated ticket.” Show the matching customer row without reloading. |
| 2:15–2:30 | Open Analytics. “These are current routes, available confidence scores and recorded escalations. The synthetic demo illustrates the workflow. Independent human evaluation is pending.” |
