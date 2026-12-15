"""Non-persistent in-memory repository for local development and tests."""

from __future__ import annotations

from copy import deepcopy
from threading import RLock
from typing import Any

from app.repositories.base import BaseRepository


def apply_query(
    docs: list[dict[str, Any]],
    *,
    filters: dict[str, Any] | None = None,
    search: str | None = None,
    search_fields: list[str] | None = None,
    sort_by: str | None = None,
    sort_desc: bool = False,
    page: int = 1,
    page_size: int = 50,
) -> tuple[list[dict[str, Any]], int]:
    """Pure filtering, substring search, sorting, and pagination helper."""
    result = docs

    if filters:
        for key, expected in filters.items():
            if expected is None:
                continue
            filtered = []
            for doc in result:
                actual = doc.get(key)
                if isinstance(actual, list):
                    if expected in actual:
                        filtered.append(doc)
                elif actual == expected:
                    filtered.append(doc)
            result = filtered

    if search and search.strip() and search_fields:
        needle = search.strip().lower()
        result = [
            doc
            for doc in result
            if any(needle in str(doc.get(field, "")).lower() for field in search_fields)
        ]

    if sort_by:
        result = sorted(
            result,
            key=lambda doc: (
                doc.get(sort_by) is None,
                str(doc.get(sort_by, "")).lower()
                if isinstance(doc.get(sort_by), str)
                else doc.get(sort_by, 0),
            ),
            reverse=sort_desc,
        )

    total = len(result)
    safe_page = max(1, page)
    safe_size = max(1, min(page_size, 500))
    start = (safe_page - 1) * safe_size
    end = start + safe_size
    return result[start:end], total


class InMemoryRepository(BaseRepository):
    """Thread-safe workspace-isolated in-memory document store.

    NOTE: Data stored here is non-persistent and is cleared on server restart.
    """

    backend_name = "in_memory"
    is_persistent = False

    def __init__(self) -> None:
        self._lock = RLock()
        # Structure: { workspace_id: { collection: { doc_id: document_dict } } }
        self._store: dict[str, dict[str, dict[str, dict[str, Any]]]] = {}

    def get(self, collection: str, doc_id: str, workspace_id: str) -> dict[str, Any] | None:
        with self._lock:
            doc = self._store.get(workspace_id, {}).get(collection, {}).get(doc_id)
            return deepcopy(doc) if doc is not None else None

    def list(self, collection: str, workspace_id: str) -> list[dict[str, Any]]:
        with self._lock:
            docs = self._store.get(workspace_id, {}).get(collection, {})
            return [deepcopy(doc) for doc in docs.values()]

    def upsert(
        self, collection: str, doc_id: str, workspace_id: str, data: dict[str, Any]
    ) -> dict[str, Any]:
        with self._lock:
            ws = self._store.setdefault(workspace_id, {})
            col = ws.setdefault(collection, {})
            stored = deepcopy(data)
            stored["id"] = doc_id
            stored["workspaceId"] = workspace_id
            col[doc_id] = stored
            return deepcopy(stored)

    def batch_upsert(
        self, collection: str, workspace_id: str, items: list[tuple[str, dict[str, Any]]]
    ) -> None:
        with self._lock:
            ws = self._store.setdefault(workspace_id, {})
            col = ws.setdefault(collection, {})
            for doc_id, data in items:
                stored = deepcopy(data)
                stored["id"] = doc_id
                stored["workspaceId"] = workspace_id
                col[doc_id] = stored

    def delete(self, collection: str, doc_id: str, workspace_id: str) -> bool:
        with self._lock:
            col = self._store.get(workspace_id, {}).get(collection)
            if not col or doc_id not in col:
                return False
            del col[doc_id]
            return True

    def clear_workspace(self, workspace_id: str) -> None:
        with self._lock:
            self._store.pop(workspace_id, None)

    def query(
        self,
        collection: str,
        workspace_id: str,
        *,
        filters: dict[str, Any] | None = None,
        search: str | None = None,
        search_fields: list[str] | None = None,
        sort_by: str | None = None,
        sort_desc: bool = False,
        page: int = 1,
        page_size: int = 50,
    ) -> tuple[list[dict[str, Any]], int]:
        docs = self.list(collection, workspace_id)
        return apply_query(
            docs,
            filters=filters,
            search=search,
            search_fields=search_fields,
            sort_by=sort_by,
            sort_desc=sort_desc,
            page=page,
            page_size=page_size,
        )
