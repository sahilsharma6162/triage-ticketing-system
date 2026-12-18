# Hybrid ticket routing evaluation

[Screened run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50325653746/job/155239717924) · [Aggregate output](hybrid-screened.json) · [Scenario results](hybrid-regression.json)

## What gets routed?

The FastAPI service first runs the five-category DistilBERT checkpoint. A score of 0.90 or higher permits automatic routing unless a phrase indicates shipping, returns or privacy. Lower scores and rule matches are referred to Qwen3 4B through Ollama when configured. These suggestions require human confirmation. Without Ollama they remain manual cases.

## Existing holdout with template screening

The run used the 195 examples described in the [generalization report](generalization.md). Exact matches use the existing five labels. No relabeling followed the run. The 16 separate regression scenarios were excluded.

| Path | Requests | Exact matches | Median | p95 |
|---|---:|---:|---:|---:|
| Automatic | 168 | 159 (94.64%) | 33.48 ms | 60.40 ms |
| Suggested for staff review | 27 | 15 (55.56%) | 3,686.21 ms | 4,401.19 ms |
| Combined suggestions | 195 | 174 (89.23%) | 34.98 ms | 3,805.69 ms |

Automatic coverage was 86.15%. Nine automatic decisions disagreed with the reference. Only 27 cases called Qwen. The review path includes both classifiers. Four suggestions were outside the original five labels, so none could match the fixture by construction. Every mismatch was retained. Macro F1 over the five reference classes was 90.31%.

The frozen classifier alone matched 177/195 when forced to predict one of five labels. The hybrid system matched three fewer. This evidence supports keeping Qwen advisory. No human resolution or improvement in customer outcomes was measured. The 195 examples have been used in prior analysis, so an independent dataset is necessary before claiming generalization.

The timing covers individual in-process FastAPI test client requests on a CPU runner with a warmed Ollama process. It excludes the job queue, ticket submission, human intervention and browser rendering. See the [separate load test](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50325862513/job/155240448061) for API acceptance.

## Eight-category scenario check

[Regression run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50324864537/job/155236981304) used two authored requests per category. Eight requests went through automatic routing and eight required review. The expected and suggested categories matched in all 16 scenarios. All six scenarios for shipping, returns and privacy reached review. These are development cases, unsuitable for estimating eight-class accuracy.

To rerun with the same local weights, start Ollama with qwen3:4b installed. Install the Python dependencies and set MODEL_DIR, OLLAMA_URL and PYTHONPATH=ml. From the repository root run python ml/hybrid_check.py and python experiments/kaggle/hybrid_holdout.py. The original checkpoint was saved as a temporary training artifact. A retrained checkpoint can produce different results.
