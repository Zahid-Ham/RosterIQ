"""Deterministic, idempotent sample dataset generator for RosterIQ.

All counts in DatasetSummaryResponse are computed dynamically from persisted records.
All employee names, brand names, and holidays are clearly fictional synthetic data.
"""

from __future__ import annotations

from collections import Counter
from threading import RLock
from typing import Any

from app.core.errors import AppError

from app.repositories.base import BaseRepository
from app.schemas.domain import DatasetSummaryResponse, DemoScenarioInfo, ScenarioKey
from app.utils.time_utils import utc_now_iso

# Bounded process-local locks to prevent concurrent demo seeding.
_SEED_LOCKS = tuple(RLock() for _ in range(64))


def _workspace_seed_lock(workspace_id: str):
    return _SEED_LOCKS[hash(workspace_id) % len(_SEED_LOCKS)]


SCENARIOS: list[DemoScenarioInfo] = [
    DemoScenarioInfo(
        key="feasible_baseline",
        name="Feasible Baseline",
        description=(
            "32 employees, 25 brands (80% single-resource), 3 pods, and 4 core processes "
            "with eligible backup allocations and realistic effort capacities."
        ),
    ),
    DemoScenarioInfo(
        key="infeasible_shortage",
        name="Infeasible Shortage Scenario",
        description=(
            "Same 32-employee, 25-brand structure, but with no eligible backups on a "
            "365-day single-resource brand during approved leave and an understaffed "
            "multi-resource process day."
        ),
    ),
]

FICTIONAL_EMPLOYEES: list[tuple[str, str, str, list[str], int, list[int], bool]] = [
    # (fullName, designation, podId, skills, capacityMin, preferredOffWeekdays, worksOnPublicHolidays)
    # Pod A — 11 employees (emp_01 = Lead)
    ("Aarav Mehta", "Pod Lead - CX Ops", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [6], True),
    ("Neha Kulkarni", "Senior CX Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [0], True),
    ("Rohan Deshmukh", "CX Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [5], True),
    ("Priya Nair", "CX Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [1], True),
    ("Vikram Iyer", "ACC Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [2], True),
    ("Ananya Sharma", "CX Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [3], True),
    ("Siddharth Verma", "Retention Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [4], True),
    ("Kavya Menon", "CX Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [6], True),
    ("Arjun Kapoor", "NDR Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [2], True),
    ("Divya Rao", "CX Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [1], True),
    ("Karan Joshi", "Retention Specialist", "pod_a", ["CS", "ACC", "NDR", "RET"], 480, [3], True),
    # Pod B — 11 employees (emp_12 = Lead)
    ("Meera Krishnan", "Pod Lead - CX Ops", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [6], True),
    ("Nikhil Bansal", "CX Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [0], True),
    ("Ishita Sengupta", "CX Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [4], True),
    ("Rahul Chatterjee", "ACC Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [1], True),
    ("Sneha Patil", "CX Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [5], False),
    ("Aditya Malhotra", "NDR Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [2], True),
    ("Pooja Reddy", "CX Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [3], True),
    ("Varun Khanna", "CX Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [2], True),
    ("Tanvi Gupta", "Senior CX Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [6], True),
    ("Manish Tiwari", "CX Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [3], True),
    ("Ritu Agarwal", "Retention Specialist", "pod_b", ["CS", "ACC", "NDR", "RET"], 480, [4], True),
    # Pod C — 10 employees (emp_23 = Lead)
    ("Deepak Nair", "Pod Lead - CX Ops", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [6], True),
    ("Shreya Bose", "CX Specialist", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [0], True),
    ("Gaurav Sinha", "NDR Specialist", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [5], False),
    ("Nandini Pillai", "CX Specialist", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [1], True),
    ("Harsh Vardhan", "ACC Specialist", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [2], True),
    ("Aditi Saxena", "CX Specialist", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [3], True),
    ("Pranav Jain", "CX Specialist", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [4], True),
    ("Swati Mishra", "Senior CX Specialist", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [6], True),
    ("Kunal Bhatt", "CX Specialist", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [2], True),
    ("Bhavna Choudhary", "Retention Specialist", "pod_c", ["CS", "ACC", "NDR", "RET"], 480, [1], True),
]

FICTIONAL_BRANDS: list[tuple[str, str, str, str, str]] = [
    # (id, name, industry, podId, defaultCalendarId)
    # 20 Single-resource brands (brd_01..brd_20)
    ("brd_01", "Kaveri Botanics", "Skincare & Wellness", "pod_a", "cal_365"),
    ("brd_02", "Vayu Activewear", "Apparel", "pod_a", "cal_no_hol"),
    ("brd_03", "Deccan Roast", "Food & Beverage", "pod_a", "cal_sun_hol"),
    ("brd_04", "Nila Homeware", "Home & Living", "pod_a", "cal_no_hol"),
    ("brd_05", "Sora Nutrition", "Supplements", "pod_a", "cal_365"),
    ("brd_06", "Tara Jewels", "Accessories", "pod_a", "cal_sun_hol"),
    ("brd_07", "Aranya Essentials", "Personal Care", "pod_a", "cal_no_hol"),
    ("brd_08", "Mithi Chocolates", "Food & Beverage", "pod_b", "cal_365"),
    ("brd_09", "LoomCraft Studio", "Apparel", "pod_b", "cal_sun_hol"),
    ("brd_10", "Zest Hydration", "Beverages", "pod_b", "cal_no_hol"),
    ("brd_11", "Peepal Sleep", "Home & Living", "pod_b", "cal_365"),
    ("brd_12", "Ojas Ayurveda", "Wellness", "pod_b", "cal_no_hol"),
    ("brd_13", "Kite Audio", "Consumer Electronics", "pod_b", "cal_custom_mon_sat"),
    ("brd_14", "Bramble Kids", "Kids & Baby", "pod_c", "cal_sun_hol"),
    ("brd_15", "Solis Eyewear", "Accessories", "pod_c", "cal_no_hol"),
    ("brd_16", "Cinder Petcare", "Pet Supplies", "pod_c", "cal_365"),
    ("brd_17", "Terra Ceramics", "Home & Living", "pod_c", "cal_sun_hol"),
    ("brd_18", "Pulse Gear", "Fitness", "pod_c", "cal_no_hol"),
    ("brd_19", "Indigo Paper", "Stationery", "pod_c", "cal_custom_mon_sat"),
    ("brd_20", "Aether Fragrances", "Beauty", "pod_c", "cal_no_hol"),
    # 3 Dual-resource brands (brd_21..brd_23)
    ("brd_21", "Monsoon Outdoors", "Apparel & Gear", "pod_a", "cal_365"),
    ("brd_22", "Saffron Pantry", "Gourmet Food", "pod_a", "cal_no_hol"),
    ("brd_23", "Velvet Loom", "Textiles", "pod_b", "cal_sun_hol"),
    # 2 Triple-resource brands (brd_24..brd_25)
    ("brd_24", "Nova Techwear", "Consumer Electronics", "pod_b", "cal_365"),
    ("brd_25", "Verdant Living", "Sustainable Home", "pod_c", "cal_no_hol"),
]


def _emp_id(index_1_based: int) -> str:
    return f"emp_{index_1_based:02d}"


def build_seed_data(workspace_id: str, scenario: ScenarioKey = "feasible_baseline") -> dict[str, list[tuple[str, dict[str, Any]]]]:
    """Construct complete deterministic collections for the requested scenario."""
    now = utc_now_iso()

    # 1. Calendars
    calendars: list[tuple[str, dict[str, Any]]] = [
        (
            "cal_365",
            {
                "name": "365 Days (All Days & Holidays)",
                "calendarType": "all_days",
                "workingWeekdays": [0, 1, 2, 3, 4, 5, 6],
                "operatesOnPublicHolidays": True,
                "dateOverrides": {},
                "active": True,
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "cal_no_hol",
            {
                "name": "Every Day Except Public Holidays",
                "calendarType": "except_public_holidays",
                "workingWeekdays": [0, 1, 2, 3, 4, 5, 6],
                "operatesOnPublicHolidays": False,
                "dateOverrides": {},
                "active": True,
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "cal_sun_hol",
            {
                "name": "Sundays & Public Holidays Off",
                "calendarType": "sundays_and_holidays_off",
                "workingWeekdays": [0, 1, 2, 3, 4, 5],
                "operatesOnPublicHolidays": False,
                "dateOverrides": {"2026-12-27": True},  # Synthetic year-end surge Sunday override
                "active": True,
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "cal_custom_mon_sat",
            {
                "name": "Custom Mon–Sat (Synthetic Holiday Rule)",
                "calendarType": "custom",
                "workingWeekdays": [0, 1, 2, 3, 4, 5],
                "operatesOnPublicHolidays": False,
                "dateOverrides": {"2026-12-26": False},  # Synthetic closure override
                "active": True,
                "createdAt": now,
                "updatedAt": now,
            },
        ),
    ]

    # 2. Synthetic Public Holidays
    holidays: list[tuple[str, dict[str, Any]]] = [
        (
            "hol_2026_12_25",
            {
                "calendarId": None,
                "name": "Christmas Day (Synthetic Demo)",
                "date": "2026-12-25",
                "description": "Global synthetic public holiday for demo testing.",
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "hol_2027_01_01",
            {
                "calendarId": None,
                "name": "New Year's Day (Synthetic Demo)",
                "date": "2027-01-01",
                "description": "Global synthetic public holiday for boundary-month testing.",
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "hol_2027_01_26",
            {
                "calendarId": None,
                "name": "Republic Day (Synthetic Demo)",
                "date": "2027-01-26",
                "description": "Global synthetic public holiday.",
                "createdAt": now,
                "updatedAt": now,
            },
        ),
    ]

    # 3. Pods (leads belong to their respective pods)
    pods: list[tuple[str, dict[str, Any]]] = [
        (
            "pod_a",
            {
                "name": "Pod A",
                "description": "North & Wellness D2C brands pod (11 employees).",
                "leadEmployeeId": _emp_id(1),
                "active": True,
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "pod_b",
            {
                "name": "Pod B",
                "description": "Apparel, Electronics & Lifestyle pod (11 employees).",
                "leadEmployeeId": _emp_id(12),
                "active": True,
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "pod_c",
            {
                "name": "Pod C",
                "description": "Home, Petcare & Growth D2C pod (10 employees).",
                "leadEmployeeId": _emp_id(23),
                "active": True,
                "createdAt": now,
                "updatedAt": now,
            },
        ),
    ]

    # 4. Processes (4 core types)
    processes: list[tuple[str, dict[str, Any]]] = [
        ("proc_cs", {"name": "Customer Support", "code": "CS", "description": "Inbound order, product, and resolution support.", "active": True, "createdAt": now, "updatedAt": now}),
        ("proc_acc", {"name": "Abandoned Cart Conversions", "code": "ACC", "description": "Outbound recovery of incomplete checkouts.", "active": True, "createdAt": now, "updatedAt": now}),
        ("proc_ndr", {"name": "Non-Delivery Report Management", "code": "NDR", "description": "Courier exception handling and re-attempt coordination.", "active": True, "createdAt": now, "updatedAt": now}),
        ("proc_ret", {"name": "Retention", "code": "RET", "description": "Repeat-purchase outreach and loyalty follow-ups.", "active": True, "createdAt": now, "updatedAt": now}),
    ]

    # 5. Employees (32 active)
    employees: list[tuple[str, dict[str, Any]]] = []
    for idx, (full_name, designation, pod_id, skills, capacity, off_days, works_holidays) in enumerate(
        FICTIONAL_EMPLOYEES, start=1
    ):
        slug = full_name.lower().replace(" ", ".")
        employees.append(
            (
                _emp_id(idx),
                {
                    "employeeCode": f"EMP{idx:03d}",
                    "fullName": full_name,
                    "email": f"{slug}@demo.rosteriq.local",
                    "designation": designation,
                    "podId": pod_id,
                    "employmentStatus": "active",
                    "skills": skills,
                    "dailyCapacityMinutes": capacity,
                    "preferredWeeklyOffDays": off_days,
                    "weeklyOffCount": 1,
                    "availabilityWindows": [{"start": "09:00", "end": "18:00"}],
                    "holidayCalendarId": "cal_no_hol",
                    "worksOnPublicHolidays": works_holidays,
                    "active": True,
                    "createdAt": now,
                    "updatedAt": now,
                },
            )
        )

    # 6. Brands (25 active)
    brands: list[tuple[str, dict[str, Any]]] = []
    for idx, (bid, name, industry, pod_id, default_cal) in enumerate(FICTIONAL_BRANDS, start=1):
        brands.append(
            (
                bid,
                {
                    "name": name,
                    "brandCode": f"BRD{idx:02d}",
                    "industry": industry,
                    "podId": pod_id,
                    "defaultCalendarId": default_cal,
                    "description": f"Synthetic D2C brand ({industry}) managed by {pod_id.upper()}.",
                    "active": True,
                    "createdAt": now,
                    "updatedAt": now,
                },
            )
        )

    # 7. BrandProcesses & Allocations
    # Single-resource brands (20): brd_01..brd_07 -> emp_01..07; brd_08..13 -> emp_12..17; brd_14..20 -> emp_23..29
    single_map: list[tuple[str, str]] = [
        ("brd_01", _emp_id(1)),
        ("brd_02", _emp_id(2)),
        ("brd_03", _emp_id(3)),
        ("brd_04", _emp_id(4)),
        ("brd_05", _emp_id(5)),
        ("brd_06", _emp_id(6)),
        ("brd_07", _emp_id(7)),
        ("brd_08", _emp_id(12)),
        ("brd_09", _emp_id(13)),
        ("brd_10", _emp_id(14)),
        ("brd_11", _emp_id(15)),
        ("brd_12", _emp_id(16)),
        ("brd_13", _emp_id(17)),
        ("brd_14", _emp_id(23)),
        ("brd_15", _emp_id(24)),
        ("brd_16", _emp_id(25)),
        ("brd_17", _emp_id(26)),
        ("brd_18", _emp_id(27)),
        ("brd_19", _emp_id(28)),
        ("brd_20", _emp_id(29)),
    ]

    brand_processes: list[tuple[str, dict[str, Any]]] = []
    allocations: list[tuple[str, dict[str, Any]]] = []
    bp_seq = 1
    alc_seq = 1

    def add_bp(
        brand_id: str,
        process_id: str,
        *,
        cal_override: str | None = None,
        min_staff: int = 1,
        weekday_overrides: dict[str, int] | None = None,
        date_overrides: dict[str, int] | None = None,
        effort: int = 180,
        mode: str = "flexible",
        shift_start: str | None = None,
        shift_end: str | None = None,
        exclusive: bool = False,
        skills: list[str] | None = None,
        priority: int = 1,
    ) -> str:
        nonlocal bp_seq
        bp_id = f"bp_{bp_seq:03d}"
        bp_seq += 1
        brand_processes.append(
            (
                bp_id,
                {
                    "brandId": brand_id,
                    "processId": process_id,
                    "calendarOverrideId": cal_override,
                    "minimumStaff": min_staff,
                    "weekdayStaffOverrides": weekday_overrides or {},
                    "dateStaffOverrides": date_overrides or {},
                    "effortMinutes": effort,
                    "assignmentMode": mode,
                    "shiftStart": shift_start,
                    "shiftEnd": shift_end,
                    "exclusiveAssignment": exclusive,
                    "requiredSkills": skills or [],
                    "priority": priority,
                    "active": True,
                    "createdAt": now,
                    "updatedAt": now,
                },
            )
        )
        return bp_id

    def add_alc(emp_id: str, bp_id: str, alc_type: str = "primary") -> None:
        nonlocal alc_seq
        alc_id = f"alc_{alc_seq:03d}"
        alc_seq += 1
        allocations.append(
            (
                alc_id,
                {
                    "employeeId": emp_id,
                    "brandProcessId": bp_id,
                    "allocationType": alc_type,
                    "effectiveFrom": "2026-01-01",
                    "effectiveTo": None,
                    "active": True,
                    "createdAt": now,
                    "updatedAt": now,
                },
            )
        )

    # Single-resource brands: primary employee manages CS (and secondary process on selected brands)
    single_cs_bps: dict[str, str] = {}
    single_sec_bps: list[tuple[str, str]] = []
    for idx, (bid, emp_id) in enumerate(single_map):
        is_fixed = idx % 5 == 0
        bp_cs = add_bp(
            bid,
            "proc_cs",
            cal_override="cal_365" if bid == "brd_01" else ("cal_no_hol" if idx == 2 else None),
            min_staff=1,
            date_overrides={"2026-12-20": 1} if bid == "brd_03" else None,
            effort=180 if is_fixed else 150,
            mode="fixed" if is_fixed else "flexible",
            shift_start="09:00" if is_fixed else None,
            shift_end="13:00" if is_fixed else None,
            exclusive=False,
            skills=["CS"],
            priority=1,
        )
        single_cs_bps[bid] = bp_cs
        add_alc(emp_id, bp_cs, "primary")

        # Selected single-resource brands have a second process handled by the same primary employee
        if idx % 3 == 0:
            sec_proc = "proc_acc" if idx % 2 == 0 else "proc_ndr"
            sec_cal = "cal_sun_hol" if sec_proc == "proc_ndr" else None
            bp_sec = add_bp(
                bid,
                sec_proc,
                cal_override=sec_cal,
                min_staff=1,
                effort=90,
                mode="flexible",
                skills=["ACC" if sec_proc == "proc_acc" else "NDR"],
                priority=2,
            )
            add_alc(emp_id, bp_sec, "primary")
            single_sec_bps.append((bp_sec, emp_id))

    # 3 Dual-resource brands (separate & overlapping processes)
    bp_21_cs = add_bp("brd_21", "proc_cs", min_staff=1, effort=180, mode="fixed", shift_start="09:00", shift_end="13:00", skills=["CS"])
    bp_21_acc = add_bp("brd_21", "proc_acc", cal_override="cal_no_hol", min_staff=1, effort=120, mode="flexible", skills=["ACC"])
    add_alc(_emp_id(8), bp_21_cs, "primary")
    add_alc(_emp_id(9), bp_21_acc, "primary")

    bp_22_cs = add_bp("brd_22", "proc_cs", min_staff=2, weekday_overrides={"6": 1}, effort=150, mode="flexible", skills=["CS"])
    add_alc(_emp_id(10), bp_22_cs, "primary")
    add_alc(_emp_id(11), bp_22_cs, "primary")

    bp_23_cs = add_bp("brd_23", "proc_cs", min_staff=1, effort=150, mode="flexible", skills=["CS"])
    bp_23_ret = add_bp("brd_23", "proc_ret", cal_override="cal_sun_hol", min_staff=1, effort=120, mode="flexible", skills=["RET"])
    add_alc(_emp_id(18), bp_23_cs, "primary")
    add_alc(_emp_id(19), bp_23_ret, "primary")

    # 2 Triple-resource brands (shared process requiring >=2 staff + separate process)
    bp_24_cs = add_bp(
        "brd_24",
        "proc_cs",
        min_staff=2,
        date_overrides={"2026-12-18": 2} if scenario == "infeasible_shortage" else {"2026-12-28": 2},
        effort=180,
        mode="fixed",
        shift_start="10:00",
        shift_end="14:00",
        skills=["CS"],
    )
    bp_24_ndr = add_bp("brd_24", "proc_ndr", cal_override="cal_no_hol", min_staff=1, effort=120, mode="flexible", skills=["NDR"])
    add_alc(_emp_id(20), bp_24_cs, "primary")
    add_alc(_emp_id(21), bp_24_cs, "primary")
    add_alc(_emp_id(22), bp_24_ndr, "primary")

    bp_25_cs = add_bp("brd_25", "proc_cs", min_staff=2, effort=150, mode="flexible", skills=["CS"])
    bp_25_ret = add_bp("brd_25", "proc_ret", cal_override="cal_sun_hol", min_staff=1, effort=120, mode="flexible", skills=["RET"])
    add_alc(_emp_id(30), bp_25_cs, "primary")
    add_alc(_emp_id(31), bp_25_cs, "primary")
    add_alc(_emp_id(32), bp_25_ret, "primary")

    # Backup allocations (explicit cross-brand / cross-pod eligibility)
    # Does NOT change primary staffing distribution (still 20 single, 3 dual, 2 triple).
    if scenario == "feasible_baseline":
        # Pod-aligned ring backups for all 20 single-resource brands (each employee backs up neighbor)
        pod_groups = [
            single_map[0:7],    # Pod A
            single_map[7:13],   # Pod B
            single_map[13:20],  # Pod C
        ]
        for group in pod_groups:
            n = len(group)
            for i, (bid, _prim_emp) in enumerate(group):
                backup_emp_1 = group[(i + 1) % n][1]
                backup_emp_2 = group[(i + 2) % n][1]
                add_alc(backup_emp_1, single_cs_bps[bid], "backup")
                # Extra cross-pod lead backup on brd_01 for planned leave coverage
                if bid == "brd_01":
                    add_alc(_emp_id(12), single_cs_bps[bid], "backup")
                else:
                    add_alc(backup_emp_2, single_cs_bps[bid], "backup")

        # Backups for secondary processes on single-resource brands
        for bp_sec, prim_emp in single_sec_bps:
            emp_num = int(prim_emp.split("_")[1])
            backup_num = 2 if emp_num == 1 else (emp_num - 1)
            backup_num_2 = 3 if emp_num in (1, 2) else (emp_num + 1 if emp_num < 32 else 30)
            add_alc(_emp_id(backup_num), bp_sec, "backup")
            if backup_num_2 != emp_num and backup_num_2 != backup_num:
                add_alc(_emp_id(backup_num_2), bp_sec, "backup")

        # Backups for dual- & triple-resource brands (non-overlapping shift slots)
        add_alc(_emp_id(9), bp_21_cs, "backup")
        add_alc(_emp_id(10), bp_21_cs, "backup")
        add_alc(_emp_id(8), bp_21_acc, "backup")
        add_alc(_emp_id(11), bp_21_acc, "backup")

        add_alc(_emp_id(8), bp_22_cs, "backup")
        add_alc(_emp_id(9), bp_22_cs, "backup")

        add_alc(_emp_id(19), bp_23_cs, "backup")
        add_alc(_emp_id(20), bp_23_cs, "backup")
        add_alc(_emp_id(18), bp_23_ret, "backup")

        add_alc(_emp_id(22), bp_24_cs, "backup")
        add_alc(_emp_id(19), bp_24_cs, "backup")
        add_alc(_emp_id(20), bp_24_ndr, "backup")
        add_alc(_emp_id(21), bp_24_ndr, "backup")

        add_alc(_emp_id(32), bp_25_cs, "backup")
        add_alc(_emp_id(29), bp_25_cs, "backup")
        add_alc(_emp_id(30), bp_25_ret, "backup")
        add_alc(_emp_id(31), bp_25_ret, "backup")
    else:
        # infeasible_shortage: intentionally NO backup on brd_01 (emp_01 on leave)
        # and NO backup on brd_24 CS (needs 2, emp_20 on leave on 2026-12-18).
        add_alc(_emp_id(4), single_cs_bps["brd_03"], "backup")
        add_alc(_emp_id(13), single_cs_bps["brd_08"], "backup")
        add_alc(_emp_id(24), single_cs_bps["brd_14"], "backup")

    # 8. Absences (approved leave, pending leave, comp-off, unavailable)
    absences: list[tuple[str, dict[str, Any]]] = [
        (
            "abs_001",
            {
                "employeeId": _emp_id(1),
                "absenceType": "leave",
                "startDate": "2026-12-15",
                "endDate": "2026-12-17",
                "status": "approved",
                "reason": "Planned family leave (demo scenario).",
                "approvedBy": "ops_manager",
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "abs_002",
            {
                "employeeId": _emp_id(14),
                "absenceType": "comp_off",
                "startDate": "2026-12-19",
                "endDate": "2026-12-19",
                "status": "approved",
                "reason": "Weekend campaign support comp-off.",
                "approvedBy": "ops_manager",
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "abs_003",
            {
                "employeeId": _emp_id(25),
                "absenceType": "leave",
                "startDate": "2026-12-22",
                "endDate": "2026-12-23",
                "status": "pending",
                "reason": "Pending personal leave request.",
                "approvedBy": None,
                "createdAt": now,
                "updatedAt": now,
            },
        ),
        (
            "abs_004",
            {
                "employeeId": _emp_id(7),
                "absenceType": "unavailable",
                "startDate": "2026-12-29",
                "endDate": "2026-12-29",
                "status": "approved",
                "reason": "Mandatory training block.",
                "approvedBy": "ops_manager",
                "createdAt": now,
                "updatedAt": now,
            },
        ),
    ]

    if scenario == "infeasible_shortage":
        absences.append(
            (
                "abs_005",
                {
                    "employeeId": _emp_id(20),
                    "absenceType": "leave",
                    "startDate": "2026-12-18",
                    "endDate": "2026-12-18",
                    "status": "approved",
                    "reason": "Creates shortage on brd_24 CS (requires 2, only 1 available).",
                    "approvedBy": "ops_manager",
                    "createdAt": now,
                    "updatedAt": now,
                },
            )
        )

    return {
        "calendars": calendars,
        "holidays": holidays,
        "pods": pods,
        "processes": processes,
        "employees": employees,
        "brands": brands,
        "brandProcesses": brand_processes,
        "allocations": allocations,
        "absences": absences,
    }


def seed_workspace(
    repo: BaseRepository,
    workspace_id: str,
    owner_id: str,
    scenario: ScenarioKey = "feasible_baseline",
    *,
    force_reset: bool = False,
    workspace_type: str = "demo",
) -> DatasetSummaryResponse:
    """Safely initialize an isolated demo workspace."""

    with _workspace_seed_lock(workspace_id):

        existing_ws = repo.get(
            "workspaces",
            workspace_id,
            workspace_id,
        )

        if existing_ws and (
            existing_ws.get("workspaceType") == "standard"
            or existing_ws.get("demo") is False
        ):
            raise AppError(
                code="DEMO_OPERATION_NOT_ALLOWED",
                message="Demo operations are not allowed on standard workspaces.",
                status_code=403,
            )

        if existing_ws and not force_reset:

            seed_status = existing_ws.get("seedStatus")

            if seed_status == "completed":
                return compute_dataset_summary(
                    repo, workspace_id
                )

            if seed_status == "initializing":
                raise AppError(
                    code="DEMO_INITIALIZATION_INCOMPLETE",
                    message=(
                        "Previous initialization did not complete. "
                        "Explicitly reset the demo workspace to recover."
                    ),
                    status_code=409,
                )

            # Preserve existing legacy workspaces.
            # Do not overwrite user-modified demo data.
            if existing_ws.get("scenario"):
                return compute_dataset_summary(
                    repo, workspace_id
                )

        if force_reset:
            repo.clear_workspace(workspace_id)

        now = utc_now_iso()

        workspace_data = {
            "name": "RosterIQ Demo Workspace",
            "ownerId": owner_id,
            "timezone": "Asia/Kolkata",
            "workspaceType": workspace_type,
            "scenario": scenario,
            "demo": True,
            "seedStatus": "initializing",
            "createdAt": (
                existing_ws.get("createdAt", now)
                if existing_ws and not force_reset
                else now
            ),
            "updatedAt": now,
        }

        repo.upsert(
            "workspaces",
            workspace_id,
            workspace_id,
            workspace_data,
        )

        seed = build_seed_data(
            workspace_id,
            scenario=scenario,
        )

        for collection, items in seed.items():
            if items:
                repo.batch_upsert(
                    collection,
                    workspace_id,
                    items,
                )

        repo.upsert(
            "auditEvents",
            f"aud_seed_{scenario}",
            workspace_id,
            {
                "actorId": owner_id,
                "entityType": "workspace",
                "entityId": workspace_id,
                "action": (
                    "reset" if force_reset
                    else "initialize"
                ),
                "changedFields": {
                    "scenario": scenario
                },
                "timestamp": now,
            },
        )

        workspace_data["seedStatus"] = "completed"
        workspace_data["updatedAt"] = utc_now_iso()

        repo.upsert(
            "workspaces",
            workspace_id,
            workspace_id,
            workspace_data,
        )

        return compute_dataset_summary(
            repo, workspace_id
        )

def compute_dataset_summary(repo: BaseRepository, workspace_id: str) -> DatasetSummaryResponse:
    """Calculate live dataset statistics from actual persisted records."""
    ws = repo.get("workspaces", workspace_id, workspace_id) or {}
    employees = repo.list("employees", workspace_id)
    brands = repo.list("brands", workspace_id)
    pods = repo.list("pods", workspace_id)
    processes = repo.list("processes", workspace_id)
    brand_processes = repo.list("brandProcesses", workspace_id)
    allocations = repo.list("allocations", workspace_id)
    calendars = repo.list("calendars", workspace_id)
    holidays = repo.list("holidays", workspace_id)
    absences = repo.list("absences", workspace_id)

    emp_by_pod = Counter(e.get("podId", "unassigned") for e in employees if e.get("active", True))
    bp_to_brand = {bp["id"]: bp["brandId"] for bp in brand_processes}

    # Count DISTINCT primary employees per brand
    primary_emps_by_brand: dict[str, set[str]] = {b["id"]: set() for b in brands if b.get("active", True)}
    primary_alloc_count = 0
    backup_alloc_count = 0
    for alc in allocations:
        if not alc.get("active", True):
            continue
        if alc.get("allocationType") == "primary":
            primary_alloc_count += 1
            brand_id = bp_to_brand.get(alc.get("brandProcessId"))
            if brand_id in primary_emps_by_brand:
                primary_emps_by_brand[brand_id].add(alc["employeeId"])
        elif alc.get("allocationType") == "backup":
            backup_alloc_count += 1

    dist_counter = Counter(str(len(emps)) for emps in primary_emps_by_brand.values())
    single_count = dist_counter.get("1", 0)
    active_brand_count = len(primary_emps_by_brand)
    single_ratio = round(single_count / active_brand_count, 4) if active_brand_count > 0 else 0.0

    cal_counter = Counter(c.get("calendarType", "custom") for c in calendars if c.get("active", True))
    abs_by_status = Counter(a.get("status", "unknown") for a in absences)
    abs_by_type = Counter(a.get("absenceType", "unknown") for a in absences)

    return DatasetSummaryResponse(
        workspaceId=workspace_id,
        scenario=ws.get("scenario"),
        employeeCount=len(employees),
        activeEmployeeCount=sum(1 for e in employees if e.get("active", True)),
        brandCount=len(brands),
        activeBrandCount=active_brand_count,
        podCount=len(pods),
        employeesPerPod=dict(sorted(emp_by_pod.items())),
        processCount=len(processes),
        brandProcessCount=len(brand_processes),
        allocationCount=len(allocations),
        primaryAllocationCount=primary_alloc_count,
        backupAllocationCount=backup_alloc_count,
        primaryStaffingDistribution=dict(sorted(dist_counter.items())),
        singleResourceBrandCount=single_count,
        singleResourceBrandRatio=single_ratio,
        calendarCount=len(calendars),
        calendarDistribution=dict(sorted(cal_counter.items())),
        holidayCount=len(holidays),
        absenceCount=len(absences),
        absencesByStatus=dict(sorted(abs_by_status.items())),
        absencesByType=dict(sorted(abs_by_type.items())),
    )
