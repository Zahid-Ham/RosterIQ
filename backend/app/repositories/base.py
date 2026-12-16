"""Abstract repository interface for workspace-scoped persistence."""

from __future__ import annotations

from abc import ABC, abstractmethod
from typing import Any


class BaseRepository(ABC):
    """Defines generic document operations implemented by storage backends."""

    backend_name: str
    is_persistent: bool

    @abstractmethod
    def get(
        self,
        collection: str,
        doc_id: str,
        workspace_id: str,
    ) -> dict[str, Any] | None:
        """Fetch a single document within a workspace by ID."""

    @abstractmethod
    def list(
        self,
        collection: str,
        workspace_id: str,
    ) -> list[dict[str, Any]]:
        """List all documents in a collection for a given workspace."""

    @abstractmethod
    def upsert(
        self,
        collection: str,
        doc_id: str,
        workspace_id: str,
        data: dict[str, Any],
    ) -> dict[str, Any]:
        """Create or replace a document within a workspace."""

    @abstractmethod
    def batch_upsert(
        self,
        collection: str,
        workspace_id: str,
        items: list[tuple[str, dict[str, Any]]],
    ) -> None:
        """Create or replace multiple documents within a workspace."""

    @abstractmethod
    def delete(
        self,
        collection: str,
        doc_id: str,
        workspace_id: str,
    ) -> bool:
        """Delete a document within a workspace. Returns True if removed."""

    @abstractmethod
    def clear_workspace(
        self,
        workspace_id: str,
    ) -> None:
        """Remove all documents belonging to a single workspace."""

    def list_matching(
        self,
        collection: str,
        workspace_id: str,
        filters: dict[str, Any] | None = None,
    ) -> list[dict[str, Any]]:
        """Return all records matching scalar equality filters.

        Provides a backward-compatible implementation for repositories
        without native server-side filtering.

        Persistent repositories can override this method to perform
        filtering directly at the database level.
        """

        active_filters = {
            key: value
            for key, value in (filters or {}).items()
            if value is not None
        }

        documents = self.list(
            collection,
            workspace_id,
        )

        if not active_filters:
            return documents

        return [
            doc
            for doc in documents
            if all(
                doc.get(key) == value
                for key, value in active_filters.items()
            )
        ]

    @abstractmethod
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
        """Query documents with filtering, search, sorting, and pagination."""
