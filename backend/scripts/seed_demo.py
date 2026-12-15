"""CLI utility to seed and summarize a RosterIQ workspace."""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from app.core.config import get_settings
from app.repositories.factory import create_repository
from app.services.demo_seed import seed_workspace


def main() -> None:
    parser = argparse.ArgumentParser(description="Seed a RosterIQ demo workspace.")
    parser.add_argument(
        "--workspace-id",
        default="dev_ws_default",
        help="Target workspace ID to seed.",
    )
    parser.add_argument(
        "--owner-id",
        default="dev_user_default",
        help="Owner actor ID for the workspace.",
    )
    parser.add_argument(
        "--scenario",
        choices=["feasible_baseline", "infeasible_shortage"],
        default="feasible_baseline",
        help="Seed scenario to generate.",
    )
    parser.add_argument(
        "--force-reset",
        action="store_true",
        help="Clear ONLY the target workspace before reseeding.",
    )
    args = parser.parse_args()

    settings = get_settings()
    if settings.app_env == "production" and args.workspace_id in ("dev_ws_default", "all", "*"):
        raise SystemExit("Refusing to seed/reset a wildcard or default dev workspace in production.")

    repo = create_repository(settings)
    summary = seed_workspace(
        repo,
        args.workspace_id,
        args.owner_id,
        scenario=args.scenario,
        force_reset=args.force_reset,
        workspace_type="development" if settings.app_env != "production" else "demo",
    )
    print(json.dumps(summary.model_dump(), indent=2))


if __name__ == "__main__":
    main()
