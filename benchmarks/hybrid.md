# Hybrid ticket routing evaluation

[Screened run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50325653746/job/155239717924) · [Aggregate output](hybrid-screened.json) · [Scenario results](hybrid-regression.json)

## What gets routed?

The FastAPI service first runs the five-category DistilBERT checkpoint. A score of 0.90 or higher permits automatic routing unless a phrase indicates shipping, returns or privacy. Lower scores and rule matches are referred to Qwen3 4B through Ollama when configured. These suggestions require human confirmation. Without Ollama they remain manual cases.

## Existing holdout with template screening

The run used the 195 examples described in the [generalization report](generalization.md). Exact matches use the existing five labels. No relabeling followed the run. The 16 separate regression scenarios were excluded.

| Path | Requests | Exact matches | Median | p95 |
|---|---:|---:|---:|---:|
| Automatic (86.15% coverage) | 168 | 159 (94.64%) | 33.48 ms | 60.40 ms |
| Suggested for staff review | 27 | 15 (55.56%) | 3,686.21 ms | 4,401.19 ms |
| Combined suggestions | 195 | 174 (89.23%) | 34.98 ms | 3,805.69 ms |

Automatic coverage was 86.15%. Nine automatic decisions disagreed with the reference. Only 27 cases called Qwen. The review path includes both classifiers. Four suggestions were outside the original five labels, so none could match the fixture by construction. Every mismatch was retained. Macro F1 over the five reference classes was 90.31%.

The frozen classifier alone matched 177/195 when forced to predict one of five labels. The hybrid system matched three fewer. This evidence supports keeping Qwen advisory. No human resolution or improvement in customer outcomes was measured. The 195 examples have been used in prior analysis, so an independent dataset is necessary before claiming generalization.

The timing covers individual in-process FastAPI test client requests on a CPU runner with a warmed Ollama process. It excludes the job queue, ticket submission, human intervention and browser rendering. See the [separate load test](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50325862513/job/155240448061) for API acceptance.

## Eight-category scenario check

[Regression run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50324864537/job/155236981304) used two authored requests per category. Eight requests went through automatic routing and eight required review. The expected and suggested categories matched in all 16 scenarios. All six scenarios for shipping, returns and privacy reached review. These are development cases, unsuitable for estimating eight-class accuracy.

To rerun with the same local weights, start Ollama with qwen3:4b installed. Install the Python dependencies and set MODEL_DIR, OLLAMA_URL and PYTHONPATH=ml. From the repository root run python ml/hybrid_check.py and python experiments/kaggle/hybrid_holdout.py. The original checkpoint was saved as a temporary training artifact. A retrained checkpoint can produce different results.

## Paired verification after security updates

The [release replay on Transformers 5.27.1](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50332489733/job/155263549334) classified each screened fixture ticket through FastAPI and separately ran the frozen DistilBERT model on exactly the same text. The extra prediction was outside the timed interval.

| Evaluation population | DistilBERT alone | Hybrid before human intervention |
|---|---:|---:|
| 168 automatic tickets (86.15% coverage) | 159/168 (94.64%) | 159/168 (94.64%) |
| 27 deferred tickets | 18/27 (66.67%) | 15/27 (55.56%) |
| All 195 screened tickets | 177/195 (90.77%) | 174/195 (89.23%) |

The automatic paths share the same model. The higher accuracy on this subset reflects selection. Qwen suggested three fewer matching labels overall. Its suggestions remain subject to review. On this run automatic p95 rose to 83.41 ms and deferred p95 to 4,719.92 ms. These are warm sequential service timings on shared CPU runners. The differences from the original run cannot be attributed to the dependency change alone.

End-to-end label accuracy equals (159 + correct independent review decisions) / 195. No independent decisions were available at verification time. Run the paired scoring commands in the README after collecting all 27 decisions. Independent fixture review measures agreement with this benchmark, while production resolution quality requires separate data.

## AI-assisted review simulation (Claude-suggested labels)

**AI-assisted review simulation (Claude-suggested labels).** Claude supplied the 27 deferred labels. No human labeled these cases in this simulation. Claude is outside the product. Qwen3:4B is the product’s advisory model. The simulation matched 20/27 deferred references (74.07%) and 179/195 overall (91.79%) after adding 159 automatic matches. DistilBERT alone matched 177/195 (90.77%). The displayed rates differ by 1.02 percentage points, just two tickets out of 195. The results are comparable. This difference provides no statistically meaningful evidence of a gain.

The unrounded gap is 100 × 2/195 percentage points. The displayed gap subtracts the two rounded percentages. Across the 27 deferred cases, DistilBERT matched 18 references and Qwen matched 15. Seven Claude mismatches count in full, including five privacy or shipping suggestions outside the five-category fixture. General Inquiry matched 5/10 and Billing & Payments 0/1. These small buckets cannot support reliable class-level conclusions. The original Claude version and generation settings are unknown. See PROGRESS.md for the historical export digest.

[Five General Inquiry mismatches](inquiry.md) compare the frozen reference with the saved simulation and a separate model replay. Keep this analysis away from reviewers until their submissions are final.
