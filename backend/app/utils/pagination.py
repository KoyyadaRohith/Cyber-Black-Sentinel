"""Reusable pagination helpers."""

from typing import Any, Dict, List, Tuple
from flask import Request


def parse_pagination(
    request: Request, default_limit: int = 25, max_limit: int = 100
) -> Tuple[int, int]:
    """Extract and bound page and limit query parameters."""
    try:
        page = max(1, int(request.args.get("page", 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        limit = int(request.args.get("limit", default_limit))
        limit = max(1, min(limit, max_limit))
    except (TypeError, ValueError):
        limit = default_limit
    return page, limit


def paginate_list(
    items: List[Any], page: int, limit: int
) -> Tuple[List[Any], Dict[str, Any]]:
    """Slice a list and return pagination metadata."""
    total = len(items)
    total_pages = max(1, (total + limit - 1) // limit)
    start = (page - 1) * limit
    end = start + limit
    sliced = items[start:end]
    meta = {
        "page": page,
        "limit": limit,
        "total": total,
        "total_pages": total_pages,
    }
    return sliced, meta
