# Independent verification of the Music Harmony notebook

## Verdict

The de-identified files are internally consistent and all emphasized primary statistics reproduce from independent calculations.

## Data integrity

- Participant records: 38 (34 completed, 4 incomplete).
- Response rows: 170 total; 136 in the matched four-clip experiment.
- Every completed participant has exactly one response for each of S1-S5 and positions 1-5.
- Participant IDs, order IDs, stimulus mappings, rating ranges, and server change scores all pass.
- Fresh extraction from both source PDFs exactly matches the two saved de-identified CSV files.
- Notebook code cells: 16; error outputs: 0.
- A clean re-execution regenerated 11 figures; every SHA-256 hash matches the corresponding original figure.

## Independently reproduced primary results

| outcome | solo_mean | harmony_mean | difference | ci_low | ci_high | cohen_dz | p_t | p_wilcoxon | holm_p |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Valence change | 0.397059 | 0.764706 | 0.367647 | -0.002581 | 0.737875 | 0.346484 | 0.051527 | 0.058096 | 0.309161 |
| Arousal change | -0.058824 | -0.279412 | -0.220588 | -0.687508 | 0.246331 | -0.164840 | 0.343456 | 0.311643 | 1.000000 |
| Stress change | -0.176471 | -0.455882 | -0.279412 | -0.884045 | 0.325221 | -0.161241 | 0.353954 | 0.261119 | 1.000000 |
| Enjoyment | 4.573529 | 4.911765 | 0.338235 | -0.033017 | 0.709488 | 0.317886 | 0.072758 | 0.042730 | 0.363790 |
| Perceived tension | 2.352941 | 2.176471 | -0.176471 | -0.464202 | 0.111261 | -0.213996 | 0.220885 | 0.231561 | 0.883541 |
| Perceived fullness | 4.058824 | 4.705882 | 0.647059 | 0.212174 | 1.081943 | 0.519148 | 0.004762 | 0.005968 | 0.033337 |
| Emotional intensity | 3.735294 | 3.926471 | 0.191176 | -0.218561 | 0.600914 | 0.162799 | 0.349384 | 0.370609 | 1.000000 |

## Interpretation check

- Perceived fullness is the only primary outcome significant after Holm correction across seven outcomes.
- Valence and enjoyment are suggestive but do not meet the paired t-test threshold and do not survive correction.
- Stress, arousal, tension, and emotional intensity are inconclusive, not evidence of no effect.
- The vocal clip has no matched solo control and therefore remains descriptive only.
- Preference tests condition on decisive Solo/Harmonized choices and exclude 'No difference' responses; the report should state this whenever discussing their p-values.
- Dictionary-based text themes are descriptive and limited by PDF-truncated comments.
- One citation label should be corrected before thesis submission: the tonal-dissonance paper linked through PMC is published in Human Brain Mapping, not NeuroImage: Reports. Its substantive summary in the notebook is accurate.

Minimum detectable paired effect at n=34, two-sided alpha=.05 and 80% power: dz=0.4950.

All detailed audit tables are saved as CSV files in this directory.
