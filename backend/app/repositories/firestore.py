"""Firebase Firestore repository implementation using Admin SDK.

Collection layout:
  workspaces/{workspaceId}
  workspaces/{workspaceId}/{collection}/{docId}

Supports:
- Workspace-isolated persistence.
- Server-side scalar equality filtering.
- Chunked batch writes.
- Backward-compatible search, sorting, and pagination.
"""

from __future__ import annotations

import logging
from typing import Any

from app.core.config import Settings
from app.repositories.base import BaseRepository
from app.repositories.in_memory import apply_query

logger = logging.getLogger("rosteriq.firestore")


WORKSPACE_SUBCOLLECTIONS = (
    "pods",
    "employees",
    "brands",
    "processes",
    "brandProcesses",
    "allocations",
    "calendars",
    "holidays",
    "absences",
    "auditEvents",
)

BATCH_CHUNK_SIZE = 450


# Known scalar fields that can safely be filtered directly
# by Firestore without changing existing array-filter semantics.
SERVER_FILTER_FIELDS = {
    "rosters": {
        "month",
        "year",
        "lifecycleStatus",
        "validationStatus",
    },
    "rosterDays": {
        "rosterId",
        "revision",
        "employeeId",
        "status",
        "locked",
    },
    "rosterCoverage": {
        "rosterId",
        "revision",
        "brandId",
        "processId",
        "coverageStatus",
    },
    "rosterConflicts": {
        "rosterId",
        "revision",
        "severity",
        "conflictType",
        "date",
        "blocking",
    },
    "rosterRevisions": {
        "rosterId",
        "revision",
    },
}


class FirestoreRepository(BaseRepository):
    """Persistent workspace-isolated repository backed by Cloud Firestore."""

    backend_name = "firestore"
    is_persistent = True

    def __init__(self, settings: Settings) -> None:
        try:
            import firebase_admin
            from firebase_admin import credentials, firestore
            from google.cloud.firestore_v1.base_query import FieldFilter

        except ImportError as exc:
            raise RuntimeError(
                "firebase-admin is required when "
                "REPOSITORY_BACKEND=firestore."
            ) from exc

        if not firebase_admin._apps:
            cred_path = (
                settings.google_application_credentials.strip()
            )

            options = (
                {"projectId": settings.firebase_project_id}
                if settings.firebase_project_id.strip()
                else None
            )

            if cred_path:
                cred = credentials.Certificate(cred_path)

                firebase_admin.initialize_app(
                    cred,
                    options=options,
                )
            else:
                firebase_admin.initialize_app(
                    options=options,
                )

        self._client = firestore.client()
        self._field_filter = FieldFilter

        logger.info(
            "Initialized FirestoreRepository for project=%s",
            settings.firebase_project_id,
        )

    def _collection_ref(
        self,
        collection: str,
        workspace_id: str,
    ):
        """Return the authorized workspace collection reference."""

        if collection == "workspaces":
            return self._client.collection("workspaces")

        return (
            self._client.collection("workspaces")
            .document(workspace_id)
            .collection(collection)
        )

    @staticmethod
    def _validate_document_scope(
        collection: str,
        doc_id: str,
        workspace_id: str,
    ) -> None:
        """Prevent cross-workspace metadata mutations."""

        if collection == "workspaces" and doc_id != workspace_id:
            raise ValueError(
                "Workspace document ID must match the workspace ID."
            )

    @staticmethod
    def _snapshot_to_document(
        snap,
        workspace_id: str,
    ) -> dict[str, Any]:
        """Convert a Firestore snapshot into a repository document."""

        data = snap.to_dict() or {}

        data["id"] = snap.id
        data["workspaceId"] = workspace_id

        return data

    def get(
        self,
        collection: str,
        doc_id: str,
        workspace_id: str,
    ) -> dict[str, Any] | None:
        """Retrieve one document from the authorized workspace."""

        # Reject unauthorized workspace reads before contacting Firestore.
        if collection == "workspaces" and doc_id != workspace_id:
            return None

        ref = self._collection_ref(
            collection,
            workspace_id,
        ).document(doc_id)

        snap = ref.get()

        if not snap.exists:
            return None

        return self._snapshot_to_document(
            snap,
            workspace_id,
        )

    def list(
        self,
        collection: str,
        workspace_id: str,
    ) -> list[dict[str, Any]]:
        """Retrieve all documents from one workspace collection."""

        if collection == "workspaces":
            doc = self.get(
                "workspaces",
                workspace_id,
                workspace_id,
            )

            return [doc] if doc else []

        docs: list[dict[str, Any]] = []

        collection_ref = self._collection_ref(
            collection,
            workspace_id,
        )

        for snap in collection_ref.stream():
            docs.append(
                self._snapshot_to_document(
                    snap,
                    workspace_id,
                )
            )

        logger.debug(
            "Firestore collection read: collection=%s documents=%d",
            collection,
            len(docs),
        )

        return docs

    def list_matching(
        self,
        collection: str,
        workspace_id: str,
        filters: dict[str, Any] | None = None,
    ) -> list[dict[str, Any]]:
        """Retrieve records using server-side scalar equality filters."""

        active_filters = {
            key: value
            for key, value in (filters or {}).items()
            if value is not None
        }

        if not active_filters:
            return self.list(
                collection,
                workspace_id,
            )

        # Workspace metadata must never be queried across users.
        if collection == "workspaces":
            return super().list_matching(
                collection,
                workspace_id,
                active_filters,
            )

        allowed_fields = SERVER_FILTER_FIELDS.get(
            collection,
            set(),
        )

        server_filters = {
            key: value
            for key, value in active_filters.items()
            if key in allowed_fields
            and isinstance(value, (str, int, float, bool))
        }

        # Preserve compatibility for fields that cannot safely
        # be pushed into a Firestore query.
        if not server_filters:
            return super().list_matching(
                collection,
                workspace_id,
                active_filters,
            )

        query_ref = self._collection_ref(
            collection,
            workspace_id,
        )

        for field, value in server_filters.items():
            query_ref = query_ref.where(
                filter=self._field_filter(
                    field,
                    "==",
                    value,
                )
            )

        docs: list[dict[str, Any]] = []

        for snap in query_ref.stream():
            data = self._snapshot_to_document(
                snap,
                workspace_id,
            )

            # Preserve the exact equality semantics of BaseRepository.
            if all(
                data.get(key) == value
                for key, value in active_filters.items()
            ):
                docs.append(data)

        logger.debug(
            "Firestore filtered read: collection=%s "
            "filter_fields=%s documents=%d",
            collection,
            list(server_filters.keys()),
            len(docs),
        )

        return docs

    def upsert(
        self,
        collection: str,
        doc_id: str,
        workspace_id: str,
        data: dict[str, Any],
    ) -> dict[str, Any]:
        """Create or replace one workspace document."""

        self._validate_document_scope(
            collection,
            doc_id,
            workspace_id,
        )

        payload = dict(data)

        payload["id"] = doc_id
        payload["workspaceId"] = workspace_id

        ref = self._collection_ref(
            collection,
            workspace_id,
        ).document(doc_id)

        ref.set(payload)

        logger.debug(
            "Firestore document write: collection=%s",
            collection,
        )

        return payload

    def batch_upsert(
        self,
        collection: str,
        workspace_id: str,
        items: list[tuple[str, dict[str, Any]]],
    ) -> None:
        """Create or replace documents using bounded batch writes."""

        if not items:
            return

        # Validate all IDs before performing any writes.
        for doc_id, _ in items:
            self._validate_document_scope(
                collection,
                doc_id,
                workspace_id,
            )

        col_ref = self._collection_ref(
            collection,
            workspace_id,
        )

        for i in range(
            0,
            len(items),
            BATCH_CHUNK_SIZE,
        ):
            batch = self._client.batch()

            chunk = items[
                i : i + BATCH_CHUNK_SIZE
            ]

            for doc_id, data in chunk:
                payload = dict(data)

                payload["id"] = doc_id
                payload["workspaceId"] = workspace_id

                batch.set(
                    col_ref.document(doc_id),
                    payload,
                )

            batch.commit()

            logger.debug(
                "Firestore batch write: collection=%s documents=%d",
                collection,
                len(chunk),
            )

    def delete(
        self,
        collection: str,
        doc_id: str,
        workspace_id: str,
    ) -> bool:
        """Delete a document and report whether it existed."""

        self._validate_document_scope(
            collection,
            doc_id,
            workspace_id,
        )

        ref = self._collection_ref(
            collection,
            workspace_id,
        ).document(doc_id)

        snap = ref.get()

        if not snap.exists:
            return False

        ref.delete()

        logger.debug(
            "Firestore document delete: collection=%s",
            collection,
        )

        return True

    def clear_workspace(
        self,
        workspace_id: str,
    ) -> None:
        """Clear the existing configured demo workspace collections."""

        ws_ref = (
            self._client.collection("workspaces")
            .document(workspace_id)
        )

        for sub in WORKSPACE_SUBCOLLECTIONS:
            collection_ref = ws_ref.collection(sub)

            while True:
                snaps = list(
                    collection_ref
                    .limit(BATCH_CHUNK_SIZE)
                    .stream()
                )

                if not snaps:
                    break

                batch = self._client.batch()

                for snap in snaps:
                    batch.delete(snap.reference)

                batch.commit()

                logger.debug(
                    "Firestore workspace cleanup: "
                    "collection=%s documents=%d",
                    sub,
                    len(snaps),
                )

                if len(snaps) < BATCH_CHUNK_SIZE:
                    break

        ws_ref.delete()

        logger.info(
            "Configured Firestore workspace collections cleared."
        )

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
        """Query records while preserving existing filtering behavior."""

        allowed_fields = SERVER_FILTER_FIELDS.get(
            collection,
            set(),
        )

        server_filters = {
            key: value
            for key, value in (filters or {}).items()
            if (
                key in allowed_fields
                and value is not None
                and isinstance(
                    value,
                    (str, int, float, bool),
                )
            )
        }

        if server_filters:
            docs = self.list_matching(
                collection,
                workspace_id,
                server_filters,
            )

        else:
            docs = self.list(
                collection,
                workspace_id,
            )

        # Retain existing array membership filtering,
        # substring search, sorting, and pagination.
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
