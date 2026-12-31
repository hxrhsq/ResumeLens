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


def export_runs(
    run_type: Optional[str] = None, limit: Optional[int] = None
) -> List[Dict[str, Any]]:
    """Full history export, including the stored payload of every run."""
    query = (
        "SELECT id, run_type, model_used, mode, headline_score, payload_json, created_at "
        "FROM eval_runs"
    )
    params: List[Any] = []
    if run_type:
        query += " WHERE run_type = ?"
        params.append(run_type)
    query += " ORDER BY created_at DESC"
    if limit is not None:
        query += " LIMIT ?"
        params.append(int(limit))

    with sqlite3.connect(DB_PATH) as conn:
        conn.row_factory = sqlite3.Row
        rows = conn.execute(query, params).fetchall()

    runs: List[Dict[str, Any]] = []
    for row in rows:
        data = dict(row)
        data["payload"] = json.loads(data.pop("payload_json"))
        runs.append(data)
    return runs


def delete_run(run_id: str) -> bool:
    """Delete a single run. Returns False when the id does not exist."""
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute("DELETE FROM eval_runs WHERE id = ?", (run_id,))
        conn.commit()
        return cursor.rowcount > 0


def delete_runs_older_than(days: int) -> int:
    """Delete every run older than `days` (UTC). Returns the number of rows removed."""
    if days <= 0:
        return 0
    with sqlite3.connect(DB_PATH) as conn:
        cursor = conn.execute(
            "DELETE FROM eval_runs WHERE created_at < datetime('now', ?)",
            (f"-{int(days)} days",),
        )
        conn.commit()
        return cursor.rowcount


def get_retention_days() -> int:
    """Retention window from RESUMELENS_RETENTION_DAYS; 0 disables automatic purge."""
    raw = os.environ.get("RESUMELENS_RETENTION_DAYS", "").strip()
    if not raw:
        return 0
    try:
        return max(0, int(raw))
    except ValueError:
        return 0


def purge_expired_runs() -> int:
    """Apply the retention policy. Called on startup; a no-op when unset."""
    days = get_retention_days()
    if days <= 0:
        return 0
    return delete_runs_older_than(days)
