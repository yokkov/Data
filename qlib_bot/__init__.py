"""Qlib-based research pipeline and paper-trading bot for US equities."""

import os

# Qlib logs runs with MLflow's file store, which recent MLflow versions refuse
# unless explicitly allowed. Must be set before qlib/mlflow are imported.
os.environ.setdefault("MLFLOW_ALLOW_FILE_STORE", "true")
