# PR #1 review brief

[Review the branch](https://github.com/sahilsharma6162/triage-ticketing-system/pull/1). This is a proposed merge only.

## What would change

Main would receive the customer and staff dashboard, Express API, PostgreSQL migrations, Redis queue, ML service, monitoring, tests and documentation. Visitors would see the Triage README, setup, screenshots and scoped benchmarks. The default demo uses local rules. The AI profile is opt-in and downloads the verified DistilBERT release and Ollama weights separately. Existing databases require the documented migrations. A Git merge alone does not migrate a database, deploy infrastructure or publish a new model.

## Recommendation

Use a merge commit after owner approval. This preserves the individual implementation and verification commits referenced in the evidence. A squash would make the default branch history shorter but would lose that direct ancestry. Recheck the current head and status checks before approving. Keep version tagging separate.

## Review evidence

- Reviewed changes from 0935dca. The largest tracked blob is the 357,700-byte ticket fixture. Only the environment example is tracked. No committed private feedback directory, weights, dependency trees, log files or cache directories were found. Path and debugger searches found no personal home paths or breakpoints. Server lifecycle logs remain. Request diagnostics now require LOG_REQUESTS=1 and print route patterns instead of user-supplied URLs. Demo sign-ins are generated locally and must stay off camera.
- [Gitleaks](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50496970787/job/155811698995) found no matches in the checkout or 77 fetched commits at c587abb. The MIT license covers project code. Check separate data and model terms before redistribution.
- [Clean Linux checkout](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50496970787/job/155811698733) ran sh scripts/verify-mac.sh with the README startup helper. The 100-user burst accepted 100/100 at 166.13 ms p95, slower than the earlier clean run at 133.08 ms. Submission excludes inference. Reference benchmarks remain unchanged.
- [Browser tests](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50496975468/job/155811712790) opened the real form offline without entering decisions. Export was checked on dummy rows only. See [reviewer procedure](reviewers.md).
- Independent human evaluation remains pending. Review the [simulation limitations](hybrid.md) before quoting any number. The optional [Mac CPU timing script](../scripts/time-cpu.sh) requires on-device verification.

## Performance caveat

At e5ae9d3 the [PR job](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50497181549) accepted all 100 submissions but failed the 200 ms p95 limit at 258.86 ms. The [parallel push run](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50497176865) measured 130.25 ms on the same commit. Both runs count. The cause remains unproven. The threshold stays in force. Check the final PR status before merging.

The next code checkpoint f582d2b passed the [PR checks](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50497510207) and [fresh checkout and scans](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50497505488), with 100/100 accepted at submission p95 of 117.62 ms and 169.56 ms respectively. These measurements do not establish a stable throughput guarantee.
