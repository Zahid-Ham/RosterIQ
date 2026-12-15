# RosterIQ — Architecture Overview

## Monorepo Boundaries

- **`frontend/`**: React.js + Vite SPA written strictly in JavaScript and JSX. Handles UI shell, routing, theme tokens, API client, and state management. Communicates exclusively with the FastAPI backend over HTTP/JSON.
- **`backend/`**: Modular FastAPI service exposing `/api/v1`. Isolates persistence behind `BaseRepository`, configuration behind Pydantic `Settings`, and scheduling logic inside `app/scheduling/` (pure Python, implemented in Phase 02).

## Request & Error Flow

1. Frontend calls `apiRequest()` in `src/services/api.js` using `VITE_API_BASE_URL`.
2. FastAPI validates requests via Pydantic schemas and dispatches to versioned routers under `/api/v1`.
3. Errors (`AppError`, `HTTPException`, `RequestValidationError`, unexpected exceptions) are normalized into:
   ```json
   { "code": "ERROR_CODE", "message": "Human readable message", "details": {} }
   ```

## Persistence Layer

- `BaseRepository` (`backend/app/repositories/base.py`) defines workspace-scoped CRUD primitives (`get`, `list`, `upsert`, `delete`, `clear_workspace`).
- `InMemoryRepository` (`backend/app/repositories/in_memory.py`) is thread-safe, workspace-isolated, returns defensive copies, and is **non-persistent across restarts**.
- Firestore backend implementation is deferred to Phase 01+ and enforced automatically when `APP_ENV=production`.
