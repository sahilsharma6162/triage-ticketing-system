# Independent review

Send only the blank review.html to each reviewer separately. Keep the analysis, fixture and model predictions out of sight.

> Could you spend 15–30 minutes categorizing 27 support tickets? Open the attached HTML in a browser and work alone, using only each ticket’s text. Choose the best available category. Please don’t use AI, look up answers or discuss choices with anyone. Keep the tab open until you click **Save reviews.json** on the last ticket. Please return the downloaded **reviews.json** unedited.

## Analyst instructions

In a fresh checkout, run `python3 benchmarks/build_form.py` to create private-feedback/review.html. The generator refuses to overwrite an existing file. Verify independent provenance before scoring. The known Claude export digest is blocked, but a digest cannot authenticate a person. Save the two original exports in separate private directories.

```sh
python3 -m unittest discover -s benchmarks -p 'test_score_review.py'
python3 benchmarks/score_review.py private-feedback/a/reviews.json private-feedback/b/reviews.json
```

Omit the second path for a single reviewer. Score each person separately against the frozen reference. Per-class precision, recall and F1 cover the 27 deferred cases. Undefined ratios are null. Overall accuracy combines each person's matches with 159 correct automatic decisions out of 168. Each pair of unequal choices counts as one disagreement, even if both differ from the reference. Percentage agreement is the matching fraction times 100. Unweighted Cohen’s kappa adjusts for chance using each reviewer’s observed category frequencies and is null when expected agreement is one. There is no automatic adjudication.

For browser verification in a fresh checkout with Playwright available, generate the blank form and run `python3 benchmarks/build_form.py --dummy`, then `node checks/form.cjs`. Only DUMMY rows are filled. Keep returned decisions and any dummy downloads outside Git.
