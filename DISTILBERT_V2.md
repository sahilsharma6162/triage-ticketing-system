# distilbert-v2 · Five-category evaluation candidate

Training commit `89da2050b80a3ad41960b3710228b4d774c5322a` (89da205), [run 50526120278](https://github.com/sahilsharma6162/triage-ticketing-system/actions/runs/50526120278). Model file `epoch3/model.safetensors` SHA-256 `6e704fd76bcbe83e2b29791cbc341fd191d0b5b58d00aafdffd203d143aef30b`.

The internal, partly synthetic benchmark used 622 training, 100 validation and 300 test tickets. Epoch 3 and the 0.70 routing threshold were selected on validation only. The cutoff maximised coverage after review rules among candidates with at least 30 automatic decisions and 95% observed validation accuracy. Test accuracy on automatic decisions fell below that target.

On 300 held-out tickets, accuracy was 90.33% (95% CI 86.39–93.75%) and macro F1 was 90.28% (86.34–93.56%). Automatic accuracy was 94.32% (91.42–96.99%) at 88.00% coverage (83.89–91.88%), with 249 correct out of 264 routed. Intervals use 2,000 group bootstrap draws.

Supporting five-fold cross-validation on 722 development tickets gave mean accuracy 89.77% ± 4.21 percentage points and macro F1 89.58% ± 4.29 percentage points (sample standard deviations). No routing threshold was tuned in the folds.

V1 and v2 are not directly comparable because the training sets, holdouts and routing policies differ. Shipping & Delivery, Returns & Exchanges and Privacy & Data have no training examples. Qwen is not part of the model. It provides separate suggestions for human review. Independent human evaluation has not been performed. The application is not deployed. This candidate leaves v1 and application defaults unchanged.

## Frozen split SHA-256 checksums

- manifest.json `d3c7b5f296c2e4d09cb7e920e091da575b98557c3398cd120608c6e2e065940c`
- fold0.txt `31383f7eabff3abe6f9e3a8e0c9ddf684a608fa8f1ee193408906f698cf5af35`
- fold1.txt `c49ffdbb8dd1bd03ff141ee598780d335993a53f2f46c33f917787ee3a3716c7`
- fold2.txt `6b75335c6d93cbf768ae80c53ac1a663d25bb1102af6df259fd4861f5524f489`
- fold3.txt `8585c157d7a811a0759c905e4186f74f41561daff0e56369dff70e72967a2341`
- fold4.txt `076b4540b0fc63699885ad76015798905b0dfc9ba530db022ae281533b6e9aba`
- test.txt `5d4db24f6c081a938a0596965fedfd19d50dbc2ad40732752bda60be35c7515e`
- train.txt `058ae69e9c8c8c885adcb016255e1839c194f4511cf1ce0aa93db7d4e6cda518`
- validation.txt `b987570c19d5a865e9028c71200eb66feeb80ae1e0d76a23099e3205627fd875`
