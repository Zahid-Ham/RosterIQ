"""Firebase Firestore repository implementation using Admin SDK.

Collection layout:
  workspaces/{workspaceId}                  (metadata document)
  workspaces/{workspaceId}/{collection}/{docId}

Supports chunked batched writes (<= 450 ops per Firestore batch) and safe
initialization errors when credentials are missing.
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


class FirestoreRepository(BaseRepository):
    """Persistent workspace-isolated repository backed by Cloud Firestore."""

    backend_name = "firestore"
    is_persistent = True

    def __init__(self, settings: Settings) -> None:
        try:
            import firebase_admin
            from firebase_admin import credentials, firestore
        except ImportError as exc:
            raise RuntimeError(
                "firebase-admin is required when REPOSITORY_BACKEND=firestore."
            ) from exc

        if not firebase_admin._apps:
            cred_path = settings.google_application_credentials.strip()
            options = (
                {"projectId": settings.firebase_project_id}
                if settings.firebase_project_id.strip()
                else None
            )
            if cred_path:
                cred = credentials.Certificate(cred_path)
                firebase_admin.initialize_app(cred, options=options)
            else:
                firebase_admin.initialize_app(options=options)

        self._client = firestore.client()
        logger.info("Initialized FirestoreRepository for project=%s", settings.firebase_project_id)

    def _collection_ref(self, collection: str, workspace_id: str):
        if collection == "workspaces":
            return self._client.collection("workspaces")
        return (
            self._client.collection("workspaces")
            .document(workspace_id)
            .collection(collection)
        )

    def get(self, collection: str, doc_id: str, workspace_id: str) -> dict[str, Any] | None:
        ref = self._collection_ref(collection, workspace_id).document(doc_id)
        snap = ref.get()
        if not snap.exists:
            return None
        data = snap.to_dict() or {}
        if collection == "workspaces" and doc_id != workspace_id:
            return None
        data["id"] = snap.id
        data["workspaceId"] = workspace_id
        return data

    def list(self, collection: str, workspace_id: str) -> list[dict[str, Any]]:
        if collection == "workspaces":
            doc = self.get("workspaces", workspace_id, workspace_id)
            return [doc] if doc else []
        docs: list[dict[str, Any]] = []
        for snap in self._collection_ref(collection, workspace_id).stream():
            data = snap.to_dict() or {}
            data["id"] = snap.id
            data["workspaceId"] = workspace_id
            docs.append(data)
        return docs

    def upsert(
        self, collection: str, doc_id: str, workspace_id: str, data: dict[str, Any]
    ) -> dict[str, Any]:
        payload = dict(data)
        payload["id"] = doc_id
        payload["workspaceId"] = workspace_id
        ref = self._collection_ref(collection, workspace_id).document(doc_id)
        ref.set(payload)
        return payload

    def batch_upsert(
        self, collection: str, workspace_id: str, items: list[tuple[str, dict[str, Any]]]
    ) -> None:
        col_ref = self._collection_ref(collection, workspace_id)
        for i in range(0, len(items), BATCH_CHUNK_SIZE):
            batch = self._client.batch()
            for doc_id, data in items[i : i + BATCH_CHUNK_SIZE]:
                payload = dict(data)
                payload["id"] = doc_id
                payload["workspaceId"] = workspace_id
                batch.set(col_ref.document(doc_id), payload)
            batch.commit()

    def delete(self, collection: str, doc_id: str, workspace_id: str) -> bool:
        ref = self._collection_ref(collection, workspace_id).document(doc_id)
        snap = ref.get()
        if not snap.exists:
            return False
        ref.delete()
        return True

    def clear_workspace(self, workspace_id: str) -> None:
        ws_ref = self._client.collection("workspaces").document(workspace_id)
        for sub in WORKSPACE_SUBCOLLECTIONS:
            snaps = list(ws_ref.collection(sub).stream())
            for i in range(0, len(snaps), BATCH_CHUNK_SIZE):
                batch = self._client.batch()
                for snap in snaps[i : i + BATCH_CHUNK_SIZE]:
                    batch.delete(snap.reference)
                batch.commit()
        ws_ref.delete()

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
