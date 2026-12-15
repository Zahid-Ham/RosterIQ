"""Tests for the in-memory repository implementation."""

from __future__ import annotations

from app.repositories.in_memory import InMemoryRepository


def test_in_memory_repository_metadata(repository: InMemoryRepository) -> None:
    assert repository.backend_name == "in_memory"
    assert repository.is_persistent is False


def test_upsert_get_list_delete_are_workspace_isolated(
    repository: InMemoryRepository,
) -> None:
    created = repository.upsert(
        "pods", "pod-1", "ws-a", {"name": "Pod Alpha", "active": True}
    )
    assert created["id"] == "pod-1"
    assert created["workspaceId"] == "ws-a"

    assert repository.get("pods", "pod-1", "ws-a") is not None
    assert repository.get("pods", "pod-1", "ws-b") is None
    assert len(repository.list("pods", "ws-a")) == 1
    assert len(repository.list("pods", "ws-b")) == 0

    assert repository.delete("pods", "pod-1", "ws-b") is False
    assert repository.delete("pods", "pod-1", "ws-a") is True
    assert repository.get("pods", "pod-1", "ws-a") is None


def test_clear_workspace_only_clears_target_workspace(
    repository: InMemoryRepository,
) -> None:
    repository.upsert("pods", "pod-a", "ws-a", {"name": "Alpha"})
    repository.upsert("pods", "pod-b", "ws-b", {"name": "Beta"})

    repository.clear_workspace("ws-a")

    assert repository.list("pods", "ws-a") == []
    assert len(repository.list("pods", "ws-b")) == 1


def test_returned_documents_are_defensive_copies(
    repository: InMemoryRepository,
) -> None:
    repository.upsert("pods", "pod-1", "ws-a", {"name": "Original"})
    fetched = repository.get("pods", "pod-1", "ws-a")
    assert fetched is not None
    fetched["name"] = "Mutated"

    refetched = repository.get("pods", "pod-1", "ws-a")
    assert refetched is not None
    assert refetched["name"] == "Original"
