"""Authentication and workspace isolation dependencies.

Production:
  Verifies Firebase ID tokens (including Anonymous Auth) via Firebase Admin SDK.
  Workspace ID is derived strictly from the verified Firebase UID.

Development / Test:
  Supports isolated local sessions without requiring Firebase credentials using
  the optional X-Demo-Session header. Never enabled when APP_ENV == 'production'.
"""

from __future__ import annotations

import logging
import re
from dataclasses import dataclass

from fastapi import Depends, Header, status

from app.core.config import Settings, get_settings
from app.core.errors import AppError

logger = logging.getLogger("rosteriq.auth")

SESSION_ID_RE = re.compile(r"^[a-zA-Z0-9_-]{1,64}$")


@dataclass(frozen=True)
class AuthContext:
    actor_id: str
    workspace_id: str
    is_anonymous: bool
    auth_mode: str  # 'firebase' | 'development'


def _verify_firebase_token(token: str, settings: Settings) -> dict:
    """Verify a Firebase ID token using firebase_admin."""
    try:
        import firebase_admin
        from firebase_admin import auth as fb_auth
        from firebase_admin import credentials
    except ImportError as exc:
        raise AppError(
            code="AUTH_UNAVAILABLE",
            message="Firebase Admin SDK is not installed.",
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        ) from exc

    if not firebase_admin._apps:
        cred_path = settings.google_application_credentials.strip()
        if cred_path:
            cred = credentials.Certificate(cred_path)
            firebase_admin.initialize_app(cred, {"projectId": settings.firebase_project_id})
        else:
            firebase_admin.initialize_app(options={"projectId": settings.firebase_project_id})

    try:
        return fb_auth.verify_id_token(token)
    except Exception as exc:
        logger.warning("Firebase ID token verification failed: %s", exc)
        raise AppError(
            code="UNAUTHORIZED",
            message="Invalid or expired authentication token.",
            status_code=status.HTTP_401_UNAUTHORIZED,
        ) from exc


def get_auth_context(
    authorization: str | None = Header(default=None),
    x_demo_session: str | None = Header(default=None, alias="X-Demo-Session"),
    settings: Settings = Depends(get_settings),
) -> AuthContext:
    """Resolve authenticated actor and authorized workspace ID."""
    if settings.app_env == "production":
        if not authorization or not authorization.startswith("Bearer "):
            raise AppError(
                code="UNAUTHORIZED",
                message="Authentication token is required.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )
        token = authorization.split(" ", 1)[1].strip()
        if not token:
            raise AppError(
                code="UNAUTHORIZED",
                message="Authentication token is empty.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )
        decoded = _verify_firebase_token(token, settings)
        uid = decoded.get("uid")
        if not uid:
            raise AppError(
                code="UNAUTHORIZED",
                message="Verified token did not contain a user UID.",
                status_code=status.HTTP_401_UNAUTHORIZED,
            )
        sign_in_provider = (
            decoded.get("firebase", {}).get("sign_in_provider", "")
        )
        is_anon = sign_in_provider == "anonymous"
        return AuthContext(
            actor_id=uid,
            workspace_id=f"ws_{uid}",
            is_anonymous=is_anon,
            auth_mode="firebase",
        )

    # Development / test mode: isolated local sessions without Firebase credentials.
    if authorization and authorization.startswith("Bearer ") and settings.firebase_project_id:
        token = authorization.split(" ", 1)[1].strip()
        if token:
            decoded = _verify_firebase_token(token, settings)
            uid = decoded.get("uid")
            if uid:
                return AuthContext(
                    actor_id=uid,
                    workspace_id=f"ws_{uid}",
                    is_anonymous=decoded.get("firebase", {}).get("sign_in_provider") == "anonymous",
                    auth_mode="firebase",
                )

    session_key = "default"
    if x_demo_session and x_demo_session.strip():
        candidate = x_demo_session.strip()
        if not SESSION_ID_RE.match(candidate):
            raise AppError(
                code="INVALID_SESSION",
                message="X-Demo-Session must be 1–64 alphanumeric, dash, or underscore characters.",
                status_code=status.HTTP_400_BAD_REQUEST,
            )
        session_key = candidate

    return AuthContext(
        actor_id=f"dev_user_{session_key}",
        workspace_id=f"dev_ws_{session_key}",
        is_anonymous=True,
        auth_mode="development",
    )
