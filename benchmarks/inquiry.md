# General Inquiry label audit

These are the five Claude mismatches among ten deferred General Inquiry references in the **AI-assisted review simulation (Claude-suggested labels)**. The fixture column is the frozen scoring reference. It is not independent human adjudication. The original ticket-level model output was unavailable. DistilBERT and Qwen are from a [fresh replay](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50496970787/job/155811698941) on 19 December 2026. Claude supplied the saved simulation suggestions and is outside the product.

| Ticket and request | Fixture | DistilBERT replay | Qwen3:4B replay | Claude simulation |
|---|---|---|---|---|
| test_0851 · GDPR certificate | General Inquiry | General Inquiry | Privacy & Data | Privacy & Data |
| test_0975 · Data retention policy | General Inquiry | General Inquiry | Privacy & Data | Privacy & Data |
| test_0976 · Transfer account ownership | General Inquiry | General Inquiry | Account Access & Security | Account Access & Security |
| test_0990 · Change delivery address | General Inquiry | General Inquiry | Shipping & Delivery | Shipping & Delivery |
| test_1010 · Stop promotional emails | General Inquiry | General Inquiry | General Inquiry | Privacy & Data |

The two policy questions can be general requests for information or privacy topics. The address change has a clear shipping intent. Those specialist categories did not exist in the five-label fixture. The email request spans communication preferences and personal-data consent. The ownership transfer is the strongest candidate for an inconsistent label because Account Access & Security was already available, although asking about policy differs from requesting an immediate access change.

Keep all five mismatches. The small, selected group cannot establish widespread label errors. DistilBERT matching the original label does not resolve the underlying ambiguity. Document category boundaries and have independent people adjudicate a future version separately. No labels, thresholds or scores changed.

Run `REPLAY_INQUIRY=1 sh scripts/verify-ai.sh` using the README prerequisites. The read-only probe passes only the five IDs and text fields to the ML container. Models receive text only. It prints predictions for inspection without writing review files. Keep this report away from independent reviewers.
