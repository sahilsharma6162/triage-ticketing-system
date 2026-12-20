# External validation and routing candidates

[Experiment run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50317807847) · [Aggregate report](../benchmarks/noncommercial.json) · [Attribution and restrictions](NOTICE.txt)

Research use only. The training inputs and weights are excluded from Git. The experiment is separate from the live FastAPI classifier. The workflow in .github/workflows/candidate.yml pins each source revision and uploads the candidates for seven days. The fast inference loader in ml/candidate.py reproduced predicted labels and probability scores on the first 50 test examples per model within 1e-7.

## Method

Two Tobi Bueck files contributed 48,587 records. The filters excluded 20,326 non-English examples, 3,640 invalid or unsupported rows and 5,796 duplicates. Titles and bodies were normalized to lowercase English tokens. Rows with either a repeated normalized title or a repeated normalized body were dropped. Similar templates can still cross splits. Only title and body were fed to the classifier.

The remaining 18,825 examples carry low, medium or high source priority labels. A subset of 14,059 also received one of eight proxy categories from queue, type and tag metadata. These mappings have not been independently verified. The source labels have different semantics from the original five-category fixture.

Each task uses a stratified 70/15/15 split. TF-IDF and logistic regression fit on training rows only. We selected a temperature on validation negative log likelihood and scanned confidence cutoffs from 0.50 to 0.95. A cutoff had to retain at least 50 validation examples with 95% agreement. A value of 1.01 disables automatic acceptance when no threshold qualifies. The test partition is reserved for reporting. The original test partition is reused for the exploratory augmentation comparison, so a new independent test is needed before promotion.

## Findings

| Experiment | Training | Validation | Test | Accuracy | Macro F1 | Above cutoff | Correct above cutoff |
|---|---:|---:|---:|---:|---:|---:|---:|
| Three urgency levels | 13,177 | 2,824 | 2,824 | 60.98% | 59.55% | 0 | — |
| Eight proxy categories | 9,841 | 2,109 | 2,109 | 82.03% | 62.44% | 908 | 871 |
| Eight categories with Bitext supplement | 15,121 | 2,109 | 2,109 | 82.41% | 62.13% | 1,020 | 970 |

The supplemental experiment added 5,280 distinct Bitext requests across four categories to training, including 2,577 shipping requests. A disjoint-intent Bitext challenge used 3,554 other requests. Shipping F1 was 82.56% on that challenge, while account access recall was only 14.36%. Both models missed both original shipping holdout cases. Two cases cannot support a reliable shipping estimate.

**Decision.** Keep urgency rules, manual review and the five-class DistilBERT model in place. High-confidence agreement on mapped labels does not establish real-world routing precision. The next validation set should contain independently annotated, representative tickets across all eight categories and the three urgency levels. Use at least two reviewers for ambiguous cases and adjudicate disagreements before scoring.

## Reproduce

Install scikit-learn 1.7.2 in a Python 3.11 environment. Download the three pinned sources using the workflow commands into a temporary directory. Run from the repository root with the two Tobi Bueck files in the listed order followed by the Bitext CSV.

```sh
python ml/audit.py
python experiments/train.py "$TMP/aa_dataset-tickets-multi-lang-5-2-50-version.csv" "$TMP/dataset-tickets-multi-lang-4-20k.csv" "$TMP/bitext.csv"
```

Review candidate/report.json before using any model. Numerical optimization can vary slightly between runners. No raw examples belong in the published report.
