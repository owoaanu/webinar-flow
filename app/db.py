import psycopg2
from psycopg2.pool import ThreadedConnectionPool
from psycopg2.extras import RealDictCursor
from dotenv import load_dotenv
import json
import os
import threading
from typing import List, Dict, Any, Optional

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "")

_pool: Optional[ThreadedConnectionPool] = None
_pool_lock = threading.Lock()

# In-memory webinars list cache for instantaneous listing
_webinars_cache: Optional[List[Dict[str, Any]]] = None
_cache_lock = threading.Lock()


def get_pool() -> ThreadedConnectionPool:
    global _pool
    if _pool is None:
        with _pool_lock:
            if _pool is None:
                if not DATABASE_URL:
                    raise ValueError("DATABASE_URL environment variable is not set.")
                # Establish pool with keep-alive connections
                _pool = ThreadedConnectionPool(
                    minconn=1,
                    maxconn=10,
                    dsn=DATABASE_URL,
                    keepalives=1,
                    keepalives_idle=30,
                    keepalives_interval=10,
                    keepalives_count=5
                )
    return _pool


class PostgresConnectionWrapper:
    def __init__(self, conn, pool: Optional[ThreadedConnectionPool] = None):
        self.conn = conn
        self.pool = pool
        self._closed = False

    def execute(self, sql: str, params: tuple = ()):
        # Auto-translate SQLite placeholders "?" to PostgreSQL "%s"
        sql = sql.replace('?', '%s')
        cur = self.conn.cursor(cursor_factory=RealDictCursor)
        cur.execute(sql, params)
        return cur

    def commit(self):
        self.conn.commit()

    def rollback(self):
        self.conn.rollback()

    def close(self):
        if not self._closed:
            self._closed = True
            if self.pool is not None:
                try:
                    self.pool.putconn(self.conn)
                except Exception:
                    pass
            else:
                try:
                    self.conn.close()
                except Exception:
                    pass

    def __enter__(self):
        return self

    def __exit__(self, exc_type, exc_val, exc_tb):
        try:
            if exc_type:
                self.conn.rollback()
            else:
                self.conn.commit()
        finally:
            self.close()


def get_db_connection() -> PostgresConnectionWrapper:
    pool = get_pool()
    try:
        conn = pool.getconn()
        if conn.closed:
            pool.putconn(conn, close=True)
            conn = pool.getconn()
        return PostgresConnectionWrapper(conn, pool)
    except Exception as e:
        # Fallback to direct connection if pool error
        if not DATABASE_URL:
            raise ValueError("DATABASE_URL environment variable is not set.")
        conn = psycopg2.connect(DATABASE_URL)
        return PostgresConnectionWrapper(conn, None)


def invalidate_webinars_cache():
    global _webinars_cache
    with _cache_lock:
        _webinars_cache = None


def init_db():
    """Initializes the PostgreSQL database, creates tables, and pre-warms the connection pool."""
    get_pool()
    with get_db_connection() as conn:
        conn.execute("""
            CREATE TABLE IF NOT EXISTS webinars (
                id SERIAL PRIMARY KEY,
                title TEXT NOT NULL,
                transcript_text TEXT,
                big_idea TEXT,
                action_focus TEXT,
                clarification_answers TEXT, -- JSON array
                questions TEXT, -- JSON array
                sign_off_name TEXT,
                episode_number TEXT,
                google_meet_link TEXT,
                episode_date_time TEXT,
                email_subject TEXT,
                email_body_markdown TEXT,
                template_id INTEGER,
                list_ids TEXT, -- JSON array of list IDs
                campaign_id INTEGER,
                campaign_status TEXT DEFAULT 'draft', -- 'draft', 'staged', 'sent'
                quotes TEXT, -- JSON array of quotes
                video_recommendations TEXT, -- JSON array of recommendations
                current_stage TEXT DEFAULT 'upload', -- 'upload', 'clarify', 'workspace', 'publish'
                updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        """)


def get_all_webinars(force_refresh: bool = False) -> List[Dict[str, Any]]:
    """Retrieves all webinars (basic info only for listing), cached in-memory."""
    global _webinars_cache
    if not force_refresh and _webinars_cache is not None:
        return _webinars_cache

    with get_db_connection() as conn:
        cursor = conn.execute(
            "SELECT id, title, episode_number, campaign_status, current_stage, updated_at FROM webinars ORDER BY updated_at DESC"
        )
        data = [dict(row) for row in cursor.fetchall()]
        with _cache_lock:
            _webinars_cache = data
        return data


def get_webinar(webinar_id: int) -> Optional[Dict[str, Any]]:
    """Retrieves all details for a single webinar."""
    with get_db_connection() as conn:
        cursor = conn.execute("SELECT * FROM webinars WHERE id = ?", (webinar_id,))
        row = cursor.fetchone()
        if not row:
            return None
        
        webinar = dict(row)
        # Deserialize JSON fields
        for field in ["clarification_answers", "questions", "list_ids", "quotes", "video_recommendations"]:
            if webinar.get(field):
                try:
                    webinar[field] = json.loads(webinar[field])
                except Exception:
                    webinar[field] = []
            else:
                webinar[field] = []

        # Auto-normalize video recommendations so timestamps and fields are always populated
        if webinar.get("video_recommendations"):
            try:
                from app.services.gemini import normalize_video_recommendation
                webinar["video_recommendations"] = [
                    normalize_video_recommendation(v) for v in webinar["video_recommendations"]
                ]
            except Exception:
                pass

        return webinar


def create_webinar(
    title: str,
    transcript_text: str = "",
    big_idea: str = "",
    action_focus: str = "",
    clarification_answers: List[str] = None,
    questions: List[str] = None,
    sign_off_name: str = "",
    episode_number: str = "",
    google_meet_link: str = "",
    episode_date_time: str = "",
    email_subject: str = "",
    email_body_markdown: str = "",
    template_id: Optional[int] = None,
    list_ids: List[int] = None,
    campaign_id: Optional[int] = None,
    campaign_status: str = "draft",
    quotes: List[Dict[str, Any]] = None,
    video_recommendations: List[Dict[str, Any]] = None,
    current_stage: str = "upload"
) -> int:
    """Creates a new webinar record and returns the inserted ID."""
    with get_db_connection() as conn:
        cursor = conn.execute(
            """
            INSERT INTO webinars (
                title, transcript_text, big_idea, action_focus, clarification_answers, questions,
                sign_off_name, episode_number, google_meet_link, episode_date_time,
                email_subject, email_body_markdown, template_id, list_ids, campaign_id,
                campaign_status, quotes, video_recommendations, current_stage
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id
            """,
            (
                title,
                transcript_text,
                big_idea,
                action_focus,
                json.dumps(clarification_answers or []),
                json.dumps(questions or []),
                sign_off_name,
                episode_number,
                google_meet_link,
                episode_date_time,
                email_subject,
                email_body_markdown,
                template_id,
                json.dumps(list_ids or []),
                campaign_id,
                campaign_status,
                json.dumps(quotes or []),
                json.dumps(video_recommendations or []),
                current_stage
            )
        )
        row = cursor.fetchone()
        new_id = row['id'] if isinstance(row, dict) else row[0]
        invalidate_webinars_cache()
        return new_id


def update_webinar(webinar_id: int, updates: Dict[str, Any]) -> bool:
    """Updates fields of an existing webinar."""
    if not updates:
        return False
    
    # Filter valid columns
    allowed_columns = {
        "title", "transcript_text", "big_idea", "action_focus", "clarification_answers", "questions",
        "sign_off_name", "episode_number", "google_meet_link", "episode_date_time",
        "email_subject", "email_body_markdown", "template_id", "list_ids", "campaign_id",
        "campaign_status", "quotes", "video_recommendations", "current_stage"
    }
    
    set_clauses = []
    params = []
    
    for key, val in updates.items():
        if key in allowed_columns:
            set_clauses.append(f"{key} = ?")
            if key in ["clarification_answers", "questions", "list_ids", "quotes", "video_recommendations"]:
                params.append(json.dumps(val))
            else:
                params.append(val)
                
    if not set_clauses:
        return False
        
    set_clauses.append("updated_at = CURRENT_TIMESTAMP")
    query = f"UPDATE webinars SET {', '.join(set_clauses)} WHERE id = ?"
    params.append(webinar_id)
    
    with get_db_connection() as conn:
        cursor = conn.execute(query, tuple(params))
        success = cursor.rowcount > 0
        if success:
            invalidate_webinars_cache()
        return success


def delete_webinar(webinar_id: int) -> bool:
    """Deletes a webinar from the database."""
    with get_db_connection() as conn:
        cursor = conn.execute("DELETE FROM webinars WHERE id = ?", (webinar_id,))
        success = cursor.rowcount > 0
        if success:
            invalidate_webinars_cache()
        return success
