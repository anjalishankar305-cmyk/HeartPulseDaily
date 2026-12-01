# Dataset Reference

The training pipeline (`ml/inspect_and_train.py`) automatically discovers and loads the two CSV datasets from the workspace root (or this `data/` folder):

- `../CVD_cleaned.csv` — 308,854 rows × 19 columns (raw BRFSS 2021 survey table)
- `../CVD_lifestyle_clean.csv` — 308,600 rows × 20 columns (cleaned & deduplicated BRFSS table with snake_case columns, binary 0/1 encodings, `has_cvd` target, and `general_health_score`)
