import json
import sqlite3
from pathlib import Path
from typing import Any, Dict, List

DB_PATH = Path(__file__).resolve().parent.parent.parent / "resumelens.db"


def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS eval_runs (
                id TEXT PRIMARY KEY,
                run_type TEXT NOT NULL,
                model_used TEXT NOT NULL,
                mode TEXT NOT NULL,
                headline_score INTEGER NOT NULL,
                payload_json TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
            """
        )
        conn.commit()


def save_run(
    run_id: str,
    run_type: str,
    model_used: str,
    mode: str,
    headline_score: int,
    payload: Dict[str, Any],
) -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            INSERT INTO eval_runs (id, run_type, model_used, mode, headline_score, payload_json)
            VALUES (?, ?, ?, ?, ?, ?)
            """,
            (run_id, run_type, model_used, mode, headline_score, json.dumps(payload, ensure_ascii=False)),
        )
        conn.commit()


def list_recent_runs(limit: int = 10) -> List[Dict[str, Any]]:
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT id, run_type, model_used, mode, headline_score, created_at FROM eval_runs ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]
