"""Tests for the health endpoint and uniform error handling."""

from __future__ import annotations

from fastapi import HTTPException
from fastapi.testclient import TestClient

from app.core.config import Settings
from app.core.errors import AppError
from app.main import create_app


def test_health_endpoint_returns_expected_structure(client: TestClient) -> None:
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload == {
        "status": "ok",
        "service": "rosteriq-api",
        "version": "0.1.0",
        "environment": "test",
        "repository": "in_memory",
    }


def test_health_endpoint_does_not_expose_secrets(client: TestClient) -> None:
    payload = client.get("/api/v1/health").json()
    forbidden_keys = {
        "groq_api_key",
        "firebase_project_id",
        "google_application_credentials",
        "cors_origins",
    }
    assert forbidden_keys.isdisjoint(payload.keys())


def test_unknown_route_returns_standard_error_envelope(client: TestClient) -> None:
    response = client.get("/api/v1/does-not-exist")
    assert response.status_code == 404
    body = response.json()
    assert set(body.keys()) == {"code", "message", "details"}
    assert body["code"] == "NOT_FOUND"


def test_app_error_returns_standard_error_envelope() -> None:
    settings = Settings(app_env="test", repository_backend="in_memory")
    app = create_app(settings)

    @app.get("/api/v1/test-app-error")
    def trigger_app_error() -> None:
        raise AppError(
            code="REVISION_CONFLICT",
            message="Roster revision is stale.",
            status_code=409,
            details={"expected": 1, "actual": 2},
        )

    @app.get("/api/v1/test-http-error")
    def trigger_http_error() -> None:
        raise HTTPException(status_code=403, detail="Workspace access denied.")

    with TestClient(app) as local_client:
        res_app = local_client.get("/api/v1/test-app-error")
        assert res_app.status_code == 409
        assert res_app.json() == {
            "code": "REVISION_CONFLICT",
            "message": "Roster revision is stale.",
            "details": {"expected": 1, "actual": 2},
        }

        res_http = local_client.get("/api/v1/test-http-error")
        assert res_http.status_code == 403
        assert res_http.json() == {
            "code": "FORBIDDEN",
            "message": "Workspace access denied.",
            "details": {},
        }
