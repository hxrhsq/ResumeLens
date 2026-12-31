import json
import os
import sqlite3
from pathlib import Path
from typing import Any, Dict, List, Optional

# Override with RESUMELENS_DB_PATH so the container can keep history on a
# volume instead of inside the image layer (see docker-compose.yml).
_DEFAULT_DB_PATH = Path(__file__).resolve().parent.parent.parent / "resumelens.db"
DB_PATH = Path(os.environ.get("RESUMELENS_DB_PATH") or _DEFAULT_DB_PATH)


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


def list_recent_runs(limit: int = 15) -> List[Dict[str, Any]]:
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(
            "SELECT id, run_type, model_used, mode, headline_score, created_at FROM eval_runs ORDER BY created_at DESC LIMIT ?",
            (limit,),
        ).fetchall()
        return [dict(r) for r in rows]


def get_run_by_id(run_id: str) -> Optional[Dict[str, Any]]:
    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        row = conn.execute(
            "SELECT id, run_type, model_used, mode, headline_score, payload_json, created_at FROM eval_runs WHERE id = ?",
            (run_id,),
        ).fetchone()
        if not row:
            return None
        data = dict(row)
        data["payload"] = json.loads(data.pop("payload_json"))
        return data
