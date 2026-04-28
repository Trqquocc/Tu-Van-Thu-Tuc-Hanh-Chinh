"""
Raw SQL queries for reports endpoints.
Separated to keep reports.py under 200 lines.
"""
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID

from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession


def _since(days: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(days=days)


def _org_join_visitors(organization_id: Optional[UUID]) -> tuple[str, dict]:
    """Return (extra_join_sql, extra_params) to scope visitors query by org."""
    if organization_id is None:
        return "", {}
    return (
        "JOIN conversations cv ON cv.visitor_id = v.id "
        "JOIN widget_configs wc ON wc.id = cv.channel_id AND wc.organization_id = :org_id",
        {"org_id": str(organization_id)},
    )


def _org_conv_filter(organization_id: Optional[UUID]) -> tuple[str, dict]:
    """Return (extra_where_sql, extra_params) to filter conversations by org via widget_configs."""
    if organization_id is None:
        return "", {}
    return (
        "AND channel_id IN (SELECT id FROM widget_configs WHERE organization_id = :org_id)",
        {"org_id": str(organization_id)},
    )


async def query_customer_traffic(
    db: AsyncSession,
    days: int,
    organization_id: Optional[UUID] = None,
) -> list[dict]:
    """Daily visitor counts grouped by type."""
    org_join, org_params = _org_join_visitors(organization_id)
    # When org filter is active, use a subquery to scope visitors through conversations
    if organization_id is not None:
        sql = text(f"""
            SELECT
                DATE(v.created_at AT TIME ZONE 'UTC') AS date,
                COUNT(DISTINCT v.id) AS total,
                COUNT(DISTINCT v.id) FILTER (WHERE v.type = 'lead') AS leads,
                COUNT(DISTINCT v.id) FILTER (WHERE v.type = 'customer') AS customers,
                COUNT(DISTINCT v.id) FILTER (WHERE v.type = 'guest') AS guests
            FROM visitors v
            {org_join}
            WHERE v.created_at >= :since
            GROUP BY DATE(v.created_at AT TIME ZONE 'UTC')
            ORDER BY date
        """)
        params = {"since": _since(days), **org_params}
    else:
        sql = text("""
            SELECT
                DATE(created_at AT TIME ZONE 'UTC') AS date,
                COUNT(*) AS total,
                COUNT(*) FILTER (WHERE type = 'lead') AS leads,
                COUNT(*) FILTER (WHERE type = 'customer') AS customers,
                COUNT(*) FILTER (WHERE type = 'guest') AS guests
            FROM visitors
            WHERE created_at >= :since
            GROUP BY DATE(created_at AT TIME ZONE 'UTC')
            ORDER BY date
        """)
        params = {"since": _since(days)}
    result = await db.execute(sql, params)
    rows = result.fetchall()
    return [
        {
            "date": str(r.date),
            "total": r.total,
            "leads": r.leads,
            "customers": r.customers,
            "guests": r.guests,
        }
        for r in rows
    ]


async def query_customer_distribution(
    db: AsyncSession,
    organization_id: Optional[UUID] = None,
) -> dict:
    """Visitor distribution by country and conversation by channel."""
    org_join, org_params = _org_join_visitors(organization_id)
    org_conv_filter, org_conv_params = _org_conv_filter(organization_id)

    if organization_id is not None:
        country_sql = text(f"""
            SELECT COALESCE(v.country, 'Không rõ') AS name, COUNT(DISTINCT v.id) AS value
            FROM visitors v
            {org_join}
            GROUP BY v.country
            ORDER BY value DESC
            LIMIT 20
        """)
        country_params = {**org_params}
    else:
        country_sql = text("""
            SELECT COALESCE(country, 'Không rõ') AS name, COUNT(*) AS value
            FROM visitors
            GROUP BY country
            ORDER BY value DESC
            LIMIT 20
        """)
        country_params = {}

    channel_sql = text(f"""
        SELECT COALESCE(w.channel_name, 'Website') AS name, COUNT(c.id) AS value
        FROM conversations c
        LEFT JOIN widget_configs w ON w.id = c.channel_id
        WHERE 1=1 {org_conv_filter}
        GROUP BY w.channel_name
        ORDER BY value DESC
    """)
    cr = await db.execute(country_sql, country_params)
    ch = await db.execute(channel_sql, org_conv_params)
    return {
        "by_country": [{"name": r.name, "value": r.value} for r in cr.fetchall()],
        "by_channel": [{"name": r.name, "value": r.value} for r in ch.fetchall()],
    }


async def query_conversations_daily(
    db: AsyncSession,
    days: int,
    organization_id: Optional[UUID] = None,
) -> list[dict]:
    """Daily conversation stats."""
    org_conv_filter, org_conv_params = _org_conv_filter(organization_id)
    sql = text(f"""
        SELECT
            DATE(created_at AT TIME ZONE 'UTC') AS date,
            COUNT(*) AS conversations,
            COUNT(*) FILTER (WHERE status IN ('bot', 'agent')) AS open,
            COUNT(*) FILTER (WHERE status = 'agent' OR assigned_agent_id IS NOT NULL) AS participated,
            COUNT(*) FILTER (WHERE status = 'closed') AS closed
        FROM conversations
        WHERE created_at >= :since {org_conv_filter}
        GROUP BY DATE(created_at AT TIME ZONE 'UTC')
        ORDER BY date
    """)
    params = {"since": _since(days), **org_conv_params}
    result = await db.execute(sql, params)
    return [
        {
            "date": str(r.date),
            "conversations": r.conversations,
            "open": r.open,
            "participated": r.participated,
            "closed": r.closed,
        }
        for r in result.fetchall()
    ]


async def query_conversations_heatmap(
    db: AsyncSession,
    organization_id: Optional[UUID] = None,
) -> list[dict]:
    """Heatmap: conversation count by day-of-week and hour."""
    day_names = ['Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'CN']
    org_conv_filter, org_conv_params = _org_conv_filter(organization_id)
    sql = text(f"""
        SELECT
            -- PostgreSQL dow: 0=Sunday...6=Saturday, remap to 0=Mon..6=Sun
            CASE EXTRACT(DOW FROM created_at AT TIME ZONE 'UTC')
                WHEN 0 THEN 6
                ELSE EXTRACT(DOW FROM created_at AT TIME ZONE 'UTC')::int - 1
            END AS day_idx,
            EXTRACT(HOUR FROM created_at AT TIME ZONE 'UTC')::int AS hour,
            COUNT(*) AS cnt
        FROM conversations
        WHERE 1=1 {org_conv_filter}
        GROUP BY day_idx, hour
    """)
    result = await db.execute(sql, org_conv_params)
    # Build a 7x24 grid
    grid: list[list[int]] = [[0] * 24 for _ in range(7)]
    for r in result.fetchall():
        grid[r.day_idx][r.hour] = r.cnt
    return [{"day": day_names[i], "hours": grid[i]} for i in range(7)]


async def query_team_performance(
    db: AsyncSession,
    days: int,
    agent_id: Optional[str] = None,
    organization_id: Optional[UUID] = None,
) -> dict:
    """
    Team or individual performance metrics.
    If agent_id is provided, filters to that agent only.
    If organization_id is provided, scopes conversations to that org.
    """
    agent_filter = "AND a.id = :agent_id" if agent_id else ""
    org_conv_filter = (
        "AND c.channel_id IN (SELECT id FROM widget_configs WHERE organization_id = :org_id)"
        if organization_id is not None else ""
    )
    org_agent_filter = (
        "AND a.organization_id = :org_id"
        if organization_id is not None else ""
    )
    params: dict = {"since": _since(days)}
    if agent_id:
        params["agent_id"] = agent_id
    if organization_id is not None:
        params["org_id"] = str(organization_id)

    agents_sql = text(f"""
        SELECT
            a.id,
            a.full_name,
            COUNT(DISTINCT m.id) FILTER (WHERE m.sender_type = 'agent' AND m.sender_id = a.id) AS replies,
            COUNT(DISTINCT c.id) FILTER (WHERE c.assigned_agent_id = a.id AND c.created_at >= :since) AS participated,
            COUNT(DISTINCT c.id) FILTER (WHERE c.assigned_agent_id = a.id AND c.status = 'closed' AND c.created_at >= :since) AS closed
        FROM agents a
        LEFT JOIN conversations c ON c.assigned_agent_id = a.id {org_conv_filter}
        LEFT JOIN messages m ON m.conversation_id = c.id AND m.sender_type = 'agent' AND m.sender_id = a.id
        WHERE a.is_active = true {agent_filter} {org_agent_filter}
        GROUP BY a.id, a.full_name
        ORDER BY a.full_name
    """)

    # First response: time from first visitor message to first agent message per conversation
    first_response_sql = text(f"""
        WITH first_visitor AS (
            SELECT conversation_id, MIN(created_at) AS ts
            FROM messages WHERE sender_type = 'visitor'
            GROUP BY conversation_id
        ),
        first_agent AS (
            SELECT conversation_id, sender_id, MIN(created_at) AS ts
            FROM messages WHERE sender_type = 'agent'
            GROUP BY conversation_id, sender_id
        )
        SELECT
            fa.sender_id AS agent_id,
            PERCENTILE_CONT(0.5) WITHIN GROUP (
                ORDER BY EXTRACT(EPOCH FROM (fa.ts - fv.ts))
            ) AS median_first_response
        FROM first_agent fa
        JOIN first_visitor fv ON fv.conversation_id = fa.conversation_id
        JOIN conversations c ON c.id = fa.conversation_id AND c.created_at >= :since
        WHERE fa.ts > fv.ts {org_conv_filter}
        GROUP BY fa.sender_id
    """)

    # Median close time: created_at to closed_at
    close_sql = text(f"""
        SELECT
            assigned_agent_id AS agent_id,
            PERCENTILE_CONT(0.5) WITHIN GROUP (
                ORDER BY EXTRACT(EPOCH FROM (closed_at - created_at))
            ) AS median_close
        FROM conversations
        WHERE status = 'closed' AND closed_at IS NOT NULL AND created_at >= :since
          AND assigned_agent_id IS NOT NULL {org_conv_filter}
        GROUP BY assigned_agent_id
    """)

    # Overall response time (time between consecutive visitor and agent messages)
    response_sql = text(f"""
        WITH ranked AS (
            SELECT
                conversation_id,
                sender_type,
                sender_id,
                created_at,
                LAG(created_at) OVER (PARTITION BY conversation_id ORDER BY created_at) AS prev_ts,
                LAG(sender_type) OVER (PARTITION BY conversation_id ORDER BY created_at) AS prev_type
            FROM messages
        )
        SELECT
            sender_id AS agent_id,
            PERCENTILE_CONT(0.5) WITHIN GROUP (
                ORDER BY EXTRACT(EPOCH FROM (created_at - prev_ts))
            ) AS median_response
        FROM ranked r
        JOIN conversations c ON c.id = r.conversation_id AND c.created_at >= :since
        WHERE sender_type = 'agent' AND prev_type = 'visitor' AND prev_ts IS NOT NULL
          {org_conv_filter}
        GROUP BY sender_id
    """)

    since_params = {"since": _since(days)}
    if organization_id is not None:
        since_params["org_id"] = str(organization_id)

    agents_result = await db.execute(agents_sql, params)
    fr_result = await db.execute(first_response_sql, since_params)
    close_result = await db.execute(close_sql, since_params)
    resp_result = await db.execute(response_sql, since_params)

    fr_map = {str(r.agent_id): r.median_first_response for r in fr_result.fetchall()}
    close_map = {str(r.agent_id): r.median_close for r in close_result.fetchall()}
    resp_map = {str(r.agent_id): r.median_response for r in resp_result.fetchall()}

    agents_data = []
    for r in agents_result.fetchall():
        aid = str(r.id)
        mfr = fr_map.get(aid)
        mcl = close_map.get(aid)
        mre = resp_map.get(aid)
        agents_data.append({
            "id": aid,
            "name": r.full_name,
            "replies": r.replies or 0,
            "participated": r.participated or 0,
            "closed": r.closed or 0,
            "median_first_response_seconds": round(mfr) if mfr is not None else None,
            "median_response_seconds": round(mre) if mre is not None else None,
            "median_close_seconds": round(mcl) if mcl is not None else None,
        })

    # Overall medians
    all_fr = [a["median_first_response_seconds"] for a in agents_data if a["median_first_response_seconds"] is not None]
    all_re = [a["median_response_seconds"] for a in agents_data if a["median_response_seconds"] is not None]
    all_cl = [a["median_close_seconds"] for a in agents_data if a["median_close_seconds"] is not None]

    def _median(vals: list) -> Optional[int]:
        if not vals:
            return None
        s = sorted(vals)
        m = len(s) // 2
        return s[m] if len(s) % 2 else (s[m - 1] + s[m]) // 2

    return {
        "median_first_response_seconds": _median(all_fr),
        "median_response_seconds": _median(all_re),
        "median_close_seconds": _median(all_cl),
        "agents": agents_data,
    }
