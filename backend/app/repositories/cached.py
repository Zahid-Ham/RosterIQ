"""Bounded workspace-isolated repository cache.

Supports:
- Individual document caching.
- Full collection caching.
- Shared roster revision caching.
- Firestore-side filtering.
- TTL expiration and LRU eviction.
- Automatic mutation invalidation.
- Cache performance monitoring.
"""

from __future__ import annotations

import logging
from collections import OrderedDict
from copy import deepcopy
from threading import RLock
from time import monotonic
from typing import Any

from app.repositories.base import BaseRepository
from app.repositories.in_memory import apply_query
from app.repositories.firestore import SERVER_FILTER_FIELDS


logger = logging.getLogger("rosteriq.cache")


CACHE_TTLS = {
    "workspaces": 60,
    "employees": 300,
    "pods": 300,
    "brands": 300,
    "processes": 300,
    "brandProcesses": 300,
    "allocations": 300,
    "calendars": 300,
    "holidays": 300,
    "absences": 60,
    "workingRules": 300,
    "rosters": 60,
    "rosterDays": 120,
    "rosterCoverage": 120,
    "rosterConflicts": 120,
    "rosterSnapshots": 300,
    "rosterRevisions": 120,
    "rosterAssignments": 120,
    "auditEvents": 30,
}

DEFAULT_TTL = 60

MAX_CACHE_ENTRIES = 128
MAX_CACHED_DOCUMENTS = 10000


REVISION_SCOPED_COLLECTIONS = frozenset({
    "rosterDays",
    "rosterCoverage",
    "rosterConflicts",
})


class CachedRepository(BaseRepository):
    """Cache reads while preserving repository behavior."""

    def __init__(self, repository: BaseRepository):
        self._repository = repository

        self.backend_name = repository.backend_name
        self.is_persistent = repository.is_persistent

        self._cache = OrderedDict()
        self._lock = RLock()

        self._document_count = 0

        self._hits = 0
        self._misses = 0
        self._evictions = 0
        self._invalidations = 0

        self._revision_cache_hits = 0
        self._revision_cache_fetches = 0

    # ---------------------------------------------------------
    # Internal cache management
    # ---------------------------------------------------------

    def _remove(self, key):
        entry = self._cache.pop(key, None)

        if entry is not None:
            self._document_count -= entry[2]

    def _purge_expired(self):
        now = monotonic()

        expired_keys = [
            key
            for key, entry in self._cache.items()
            if now >= entry[0]
        ]

        for key in expired_keys:
            self._remove(key)

    def _read_cache(self, key):
        entry = self._cache.get(key)

        if entry is None:
            return False, None

        expires_at, value, _ = entry

        if monotonic() >= expires_at:
            self._remove(key)
            return False, None

        self._cache.move_to_end(key)

        return True, deepcopy(value)

    def _write_cache(
        self,
        key,
        value,
        collection,
    ):
        count = (
            max(1, len(value))
            if isinstance(value, list)
            else 1
        )

        self._remove(key)
        self._purge_expired()

        if count > MAX_CACHED_DOCUMENTS:
            return

        while self._cache and (
            len(self._cache) >= MAX_CACHE_ENTRIES
            or self._document_count + count
            > MAX_CACHED_DOCUMENTS
        ):
            oldest = next(iter(self._cache))

            self._remove(oldest)
            self._evictions += 1

        ttl = CACHE_TTLS.get(
            collection,
            DEFAULT_TTL,
        )

        self._cache[key] = (
            monotonic() + ttl,
            deepcopy(value),
            count,
        )

        self._document_count += count

    def _invalidate(
        self,
        workspace_id,
        collection=None,
    ):
        """Invalidate affected cache entries after a mutation."""

        keys = [
            key
            for key in self._cache
            if key[0] == workspace_id
            and (
                collection is None
                or key[1] == collection
            )
        ]

        for key in keys:
            self._remove(key)

        self._invalidations += len(keys)

    # ---------------------------------------------------------
    # Filter helpers
    # ---------------------------------------------------------

    @staticmethod
    def _normalize_filters(
        filters: dict[str, Any] | None,
    ) -> dict[str, Any]:

        return {
            key: value
            for key, value in (filters or {}).items()
            if value is not None
        }

    @staticmethod
    def _filter_documents(
        documents: list[dict[str, Any]],
        filters: dict[str, Any],
    ) -> list[dict[str, Any]]:

        if not filters:
            return documents

        return [
            doc
            for doc in documents
            if all(
                doc.get(key) == value
                for key, value in filters.items()
            )
        ]

    @staticmethod
    def _filter_cache_key(
        filters: dict[str, Any],
    ):
        """Create a deterministic, type-aware cache key."""

        if not all(
            isinstance(value, (str, int, float, bool))
            for value in filters.values()
        ):
            return None

        return tuple(
            sorted(
                (
                    key,
                    type(value).__name__,
                    value,
                )
                for key, value in filters.items()
            )
        )

    @staticmethod
    def _revision_scope(
        collection: str,
        filters: dict[str, Any],
    ) -> dict[str, Any] | None:
        """Extract a complete roster revision scope."""

        if collection not in REVISION_SCOPED_COLLECTIONS:
            return None

        roster_id = filters.get("rosterId")
        revision = filters.get("revision")

        if not isinstance(roster_id, str) or not roster_id:
            return None

        if (
            not isinstance(revision, int)
            or isinstance(revision, bool)
            or revision < 1
        ):
            return None

        return {
            "rosterId": roster_id,
            "revision": revision,
        }

    @staticmethod
    def _server_filters(
        collection: str,
        filters: dict[str, Any],
    ) -> dict[str, Any]:
        """Select fields supported by Firestore filtering."""

        allowed_fields = SERVER_FILTER_FIELDS.get(
            collection,
            set(),
        )

        return {
            key: value
            for key, value in filters.items()
            if (
                key in allowed_fields
                and isinstance(
                    value,
                    (str, int, float, bool),
                )
            )
        }

    # ---------------------------------------------------------
    # Individual document retrieval
    # ---------------------------------------------------------

    def get(
        self,
        collection: str,
        doc_id: str,
        workspace_id: str,
    ) -> dict[str, Any] | None:

        if (
            collection == "workspaces"
            and doc_id != workspace_id
        ):
            return None

        key = (
            workspace_id,
            collection,
            "get",
            doc_id,
        )

        list_key = (
            workspace_id,
            collection,
            "list",
        )

        with self._lock:

            found, value = self._read_cache(key)

            if found:
                self._hits += 1
                return value

            found, documents = self._read_cache(
                list_key
            )

            if found:
                self._hits += 1

                return next(
                    (
                        doc
                        for doc in documents
                        if doc["id"] == doc_id
                    ),
                    None,
                )

            self._misses += 1

            result = self._repository.get(
                collection,
                doc_id,
                workspace_id,
            )

            self._write_cache(
                key,
                result,
                collection,
            )

            return result

    # ---------------------------------------------------------
    # Full collection retrieval
    # ---------------------------------------------------------

    def list(
        self,
        collection: str,
        workspace_id: str,
    ) -> list[dict[str, Any]]:

        key = (
            workspace_id,
            collection,
            "list",
        )

        with self._lock:

            found, value = self._read_cache(key)

            if found:
                self._hits += 1
                return value

            self._misses += 1

            documents = self._repository.list(
                collection,
                workspace_id,
            )

            self._write_cache(
                key,
                documents,
                collection,
            )

            logger.debug(
                "Collection fetch: collection=%s "
                "documents=%d hits=%d misses=%d",
                collection,
                len(documents),
                self._hits,
                self._misses,
            )

            return documents

    # ---------------------------------------------------------
    # Shared revision and filtered retrieval
    # ---------------------------------------------------------

    def list_matching(
        self,
        collection: str,
        workspace_id: str,
        filters: dict[str, Any] | None = None,
    ) -> list[dict[str, Any]]:
        """Retrieve matching records using reusable cached scopes."""

        active_filters = self._normalize_filters(
            filters
        )

        if not active_filters:
            return self.list(
                collection,
                workspace_id,
            )

        list_key = (
            workspace_id,
            collection,
            "list",
        )

        with self._lock:

            # 1. Reuse a complete collection if already cached.

            found, documents = self._read_cache(
                list_key
            )

            if found:
                self._hits += 1

                return self._filter_documents(
                    documents,
                    active_filters,
                )

            # 2. Share roster revision records between views.
            #
            # Example:
            # rosterId + revision + employeeId
            # rosterId + revision + status
            #
            # Both can reuse the same revision cache.

            revision_scope = self._revision_scope(
                collection,
                active_filters,
            )

            if revision_scope is not None:

                revision_key = (
                    workspace_id,
                    collection,
                    "revision",
                    revision_scope["rosterId"],
                    revision_scope["revision"],
                )

                found, documents = self._read_cache(
                    revision_key
                )

                if found:

                    self._hits += 1
                    self._revision_cache_hits += 1

                    return self._filter_documents(
                        documents,
                        active_filters,
                    )

                self._misses += 1
                self._revision_cache_fetches += 1

                documents = (
                    self._repository.list_matching(
                        collection,
                        workspace_id,
                        revision_scope,
                    )
                )

                self._write_cache(
                    revision_key,
                    documents,
                    collection,
                )

                logger.debug(
                    "Revision fetch: collection=%s "
                    "revision=%s documents=%d",
                    collection,
                    revision_scope["revision"],
                    len(documents),
                )

                return self._filter_documents(
                    documents,
                    active_filters,
                )

            # 3. For other collections, select a safe
            # database-side filter scope.

            server_filters = self._server_filters(
                collection,
                active_filters,
            )

            # 4. If no database-side filters are supported,
            # reuse the full collection cache.

            if not server_filters:

                documents = self.list(
                    collection,
                    workspace_id,
                )

                return self._filter_documents(
                    documents,
                    active_filters,
                )

            # 5. Cache the database-filtered scope rather than
            # every combination of local filters.

            filter_key = self._filter_cache_key(
                server_filters
            )

            key = (
                workspace_id,
                collection,
                "matching",
                filter_key,
            )

            if filter_key is not None:

                found, documents = self._read_cache(
                    key
                )

                if found:

                    self._hits += 1

                    return self._filter_documents(
                        documents,
                        active_filters,
                    )

            # 6. Fetch only matching Firestore documents.

            self._misses += 1

            documents = self._repository.list_matching(
                collection,
                workspace_id,
                server_filters,
            )

            if filter_key is not None:

                self._write_cache(
                    key,
                    documents,
                    collection,
                )

            logger.debug(
                "Filtered fetch: collection=%s "
                "fields=%s documents=%d",
                collection,
                list(server_filters.keys()),
                len(documents),
            )

            return self._filter_documents(
                documents,
                active_filters,
            )

    # ---------------------------------------------------------
    # Create or update one document
    # ---------------------------------------------------------

    def upsert(
        self,
        collection: str,
        doc_id: str,
        workspace_id: str,
        data: dict[str, Any],
    ) -> dict[str, Any]:

        with self._lock:

            try:
                return self._repository.upsert(
                    collection,
                    doc_id,
                    workspace_id,
                    data,
                )

            finally:
                self._invalidate(
                    workspace_id,
                    collection,
                )

    # ---------------------------------------------------------
    # Batch writes
    # ---------------------------------------------------------

    def batch_upsert(
        self,
        collection: str,
        workspace_id: str,
        items: list[tuple[str, dict[str, Any]]],
    ) -> None:

        if not items:
            return

        with self._lock:

            try:
                self._repository.batch_upsert(
                    collection,
                    workspace_id,
                    items,
                )

            finally:
                self._invalidate(
                    workspace_id,
                    collection,
                )

    # ---------------------------------------------------------
    # Delete one document
    # ---------------------------------------------------------

    def delete(
        self,
        collection: str,
        doc_id: str,
        workspace_id: str,
    ) -> bool:

        with self._lock:

            try:
                return self._repository.delete(
                    collection,
                    doc_id,
                    workspace_id,
                )

            finally:
                self._invalidate(
                    workspace_id,
                    collection,
                )

    # ---------------------------------------------------------
    # Clear workspace
    # ---------------------------------------------------------

    def clear_workspace(
        self,
        workspace_id: str,
    ) -> None:

        with self._lock:

            try:
                self._repository.clear_workspace(
                    workspace_id
                )

            finally:
                self._invalidate(workspace_id)

    # ---------------------------------------------------------
    # Optimized query implementation
    # ---------------------------------------------------------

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
        """Preserve search, sorting and pagination semantics."""

        active_filters = self._normalize_filters(
            filters
        )

        server_filters = self._server_filters(
            collection,
            active_filters,
        )

        if server_filters:

            documents = self.list_matching(
                collection,
                workspace_id,
                server_filters,
            )

        else:

            documents = self.list(
                collection,
                workspace_id,
            )

        # Preserve existing array-membership filtering,
        # search, sorting and pagination behavior.

        return apply_query(
            documents,
            filters=filters,
            search=search,
            search_fields=search_fields,
            sort_by=sort_by,
            sort_desc=sort_desc,
            page=page,
            page_size=page_size,
        )

    # ---------------------------------------------------------
    # Cache performance monitoring
    # ---------------------------------------------------------

    def get_cache_stats(self) -> dict[str, Any]:

        with self._lock:

            self._purge_expired()

            total_requests = (
                self._hits + self._misses
            )

            hit_rate = (
                self._hits / total_requests * 100
                if total_requests > 0
                else 0.0
            )

            return {
                "backend": self.backend_name,
                "cacheEntries": len(self._cache),
                "cachedDocuments": self._document_count,
                "maxCacheEntries": MAX_CACHE_ENTRIES,
                "maxCachedDocuments": MAX_CACHED_DOCUMENTS,
                "hits": self._hits,
                "misses": self._misses,
                "evictions": self._evictions,
                "invalidations": self._invalidations,
                "revisionCacheHits": self._revision_cache_hits,
                "revisionCacheFetches": self._revision_cache_fetches,
                "totalRequests": total_requests,
                "hitRatePercentage": round(hit_rate, 2),
            }
