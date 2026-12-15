"""REST CRUD APIs for RosterIQ domain resources under /api/v1."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query, status

from app.core.auth import AuthContext, get_auth_context
from app.repositories.base import BaseRepository
from app.repositories.factory import get_repository
from app.schemas.domain import (
    AbsenceCreate,
    AbsenceResponse,
    AbsenceUpdate,
    AllocationCreate,
    AllocationResponse,
    AllocationUpdate,
    AuditEventResponse,
    BrandCreate,
    BrandProcessCreate,
    BrandProcessResponse,
    BrandProcessUpdate,
    BrandResponse,
    BrandUpdate,
    EmployeeCreate,
    EmployeeResponse,
    EmployeeUpdate,
    OperatingCalendarCreate,
    OperatingCalendarResponse,
    OperatingCalendarUpdate,
    PaginatedResponse,
    PodCreate,
    PodResponse,
    PodUpdate,
    ProcessCreate,
    ProcessResponse,
    ProcessUpdate,
    PublicHolidayCreate,
    PublicHolidayResponse,
    PublicHolidayUpdate,
)
from app.services import resource_service as svc

router = APIRouter()


# ---------------------------------------------------------------------------
# Pods
# ---------------------------------------------------------------------------
@router.get("/pods", response_model=PaginatedResponse[PodResponse], tags=["pods"])
def list_pods(
    search: str | None = None,
    active: bool | None = None,
    sortBy: str = "name",
    sortDesc: bool = False,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=50, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "pods",
        auth.workspace_id,
        filters={"active": active},
        search=search,
        search_fields=["name", "description"],
        sort_by=sortBy,
        sort_desc=sortDesc,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.post("/pods", response_model=PodResponse, status_code=status.HTTP_201_CREATED, tags=["pods"])
def create_pod(
    payload: PodCreate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.create_pod(repo, auth.workspace_id, auth.actor_id, payload.model_dump())


@router.get("/pods/{pod_id}", response_model=PodResponse, tags=["pods"])
def get_pod(
    pod_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.get_entity(repo, "pods", pod_id, auth.workspace_id, "Pod")


@router.patch("/pods/{pod_id}", response_model=PodResponse, tags=["pods"])
def update_pod(
    pod_id: str,
    payload: PodUpdate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.update_pod(
        repo, auth.workspace_id, auth.actor_id, pod_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/pods/{pod_id}", response_model=PodResponse, tags=["pods"])
def delete_pod(
    pod_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.archive_pod(repo, auth.workspace_id, auth.actor_id, pod_id)


# ---------------------------------------------------------------------------
# Employees
# ---------------------------------------------------------------------------
@router.get("/employees", response_model=PaginatedResponse[EmployeeResponse], tags=["employees"])
def list_employees(
    search: str | None = None,
    podId: str | None = None,
    active: bool | None = None,
    skill: str | None = None,
    sortBy: str = "employeeCode",
    sortDesc: bool = False,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=50, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "employees",
        auth.workspace_id,
        filters={"podId": podId, "active": active, "skills": skill},
        search=search,
        search_fields=["employeeCode", "fullName", "email", "designation"],
        sort_by=sortBy,
        sort_desc=sortDesc,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.post("/employees", response_model=EmployeeResponse, status_code=status.HTTP_201_CREATED, tags=["employees"])
def create_employee(
    payload: EmployeeCreate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.create_employee(repo, auth.workspace_id, auth.actor_id, payload.model_dump())


@router.get("/employees/{emp_id}", response_model=EmployeeResponse, tags=["employees"])
def get_employee(
    emp_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.get_entity(repo, "employees", emp_id, auth.workspace_id, "Employee")


@router.patch("/employees/{emp_id}", response_model=EmployeeResponse, tags=["employees"])
def update_employee(
    emp_id: str,
    payload: EmployeeUpdate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.update_employee(
        repo, auth.workspace_id, auth.actor_id, emp_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/employees/{emp_id}", response_model=EmployeeResponse, tags=["employees"])
def delete_employee(
    emp_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.archive_employee(repo, auth.workspace_id, auth.actor_id, emp_id)


# ---------------------------------------------------------------------------
# Operating Calendars
# ---------------------------------------------------------------------------
@router.get("/calendars", response_model=PaginatedResponse[OperatingCalendarResponse], tags=["calendars"])
def list_calendars(
    search: str | None = None,
    calendarType: str | None = None,
    active: bool | None = None,
    sortBy: str = "name",
    sortDesc: bool = False,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=50, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "calendars",
        auth.workspace_id,
        filters={"calendarType": calendarType, "active": active},
        search=search,
        search_fields=["name"],
        sort_by=sortBy,
        sort_desc=sortDesc,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.post("/calendars", response_model=OperatingCalendarResponse, status_code=status.HTTP_201_CREATED, tags=["calendars"])
def create_calendar(
    payload: OperatingCalendarCreate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.create_calendar(repo, auth.workspace_id, auth.actor_id, payload.model_dump())


@router.get("/calendars/{cal_id}", response_model=OperatingCalendarResponse, tags=["calendars"])
def get_calendar(
    cal_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.get_entity(repo, "calendars", cal_id, auth.workspace_id, "Operating calendar")


@router.patch("/calendars/{cal_id}", response_model=OperatingCalendarResponse, tags=["calendars"])
def update_calendar(
    cal_id: str,
    payload: OperatingCalendarUpdate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.update_calendar(
        repo, auth.workspace_id, auth.actor_id, cal_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/calendars/{cal_id}", response_model=OperatingCalendarResponse, tags=["calendars"])
def delete_calendar(
    cal_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.archive_calendar(repo, auth.workspace_id, auth.actor_id, cal_id)


# ---------------------------------------------------------------------------
# Public Holidays
# ---------------------------------------------------------------------------
@router.get("/holidays", response_model=PaginatedResponse[PublicHolidayResponse], tags=["holidays"])
def list_holidays(
    search: str | None = None,
    calendarId: str | None = None,
    sortBy: str = "date",
    sortDesc: bool = False,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=100, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "holidays",
        auth.workspace_id,
        filters={"calendarId": calendarId},
        search=search,
        search_fields=["name", "description", "date"],
        sort_by=sortBy,
        sort_desc=sortDesc,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.post("/holidays", response_model=PublicHolidayResponse, status_code=status.HTTP_201_CREATED, tags=["holidays"])
def create_holiday(
    payload: PublicHolidayCreate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.create_holiday(repo, auth.workspace_id, auth.actor_id, payload.model_dump())


@router.patch("/holidays/{hol_id}", response_model=PublicHolidayResponse, tags=["holidays"])
def update_holiday(
    hol_id: str,
    payload: PublicHolidayUpdate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.update_holiday(
        repo, auth.workspace_id, auth.actor_id, hol_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/holidays/{hol_id}", response_model=PublicHolidayResponse, tags=["holidays"])
def delete_holiday(
    hol_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.delete_holiday(repo, auth.workspace_id, auth.actor_id, hol_id)


# ---------------------------------------------------------------------------
# Brands
# ---------------------------------------------------------------------------
@router.get("/brands", response_model=PaginatedResponse[BrandResponse], tags=["brands"])
def list_brands(
    search: str | None = None,
    podId: str | None = None,
    active: bool | None = None,
    sortBy: str = "brandCode",
    sortDesc: bool = False,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=50, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "brands",
        auth.workspace_id,
        filters={"podId": podId, "active": active},
        search=search,
        search_fields=["brandCode", "name", "industry"],
        sort_by=sortBy,
        sort_desc=sortDesc,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.post("/brands", response_model=BrandResponse, status_code=status.HTTP_201_CREATED, tags=["brands"])
def create_brand(
    payload: BrandCreate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.create_brand(repo, auth.workspace_id, auth.actor_id, payload.model_dump())


@router.get("/brands/{brand_id}", response_model=BrandResponse, tags=["brands"])
def get_brand(
    brand_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.get_entity(repo, "brands", brand_id, auth.workspace_id, "Brand")


@router.patch("/brands/{brand_id}", response_model=BrandResponse, tags=["brands"])
def update_brand(
    brand_id: str,
    payload: BrandUpdate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.update_brand(
        repo, auth.workspace_id, auth.actor_id, brand_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/brands/{brand_id}", response_model=BrandResponse, tags=["brands"])
def delete_brand(
    brand_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.archive_brand(repo, auth.workspace_id, auth.actor_id, brand_id)


# ---------------------------------------------------------------------------
# Processes
# ---------------------------------------------------------------------------
@router.get("/processes", response_model=PaginatedResponse[ProcessResponse], tags=["processes"])
def list_processes(
    search: str | None = None,
    active: bool | None = None,
    sortBy: str = "code",
    sortDesc: bool = False,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=50, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "processes",
        auth.workspace_id,
        filters={"active": active},
        search=search,
        search_fields=["code", "name", "description"],
        sort_by=sortBy,
        sort_desc=sortDesc,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.post("/processes", response_model=ProcessResponse, status_code=status.HTTP_201_CREATED, tags=["processes"])
def create_process(
    payload: ProcessCreate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.create_process(repo, auth.workspace_id, auth.actor_id, payload.model_dump())


@router.get("/processes/{proc_id}", response_model=ProcessResponse, tags=["processes"])
def get_process(
    proc_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.get_entity(repo, "processes", proc_id, auth.workspace_id, "Process")


@router.patch("/processes/{proc_id}", response_model=ProcessResponse, tags=["processes"])
def update_process(
    proc_id: str,
    payload: ProcessUpdate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.update_process(
        repo, auth.workspace_id, auth.actor_id, proc_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/processes/{proc_id}", response_model=ProcessResponse, tags=["processes"])
def delete_process(
    proc_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.archive_process(repo, auth.workspace_id, auth.actor_id, proc_id)


# ---------------------------------------------------------------------------
# Brand Processes
# ---------------------------------------------------------------------------
@router.get("/brand-processes", response_model=PaginatedResponse[BrandProcessResponse], tags=["brand-processes"])
def list_brand_processes(
    brandId: str | None = None,
    processId: str | None = None,
    active: bool | None = None,
    assignmentMode: str | None = None,
    sortBy: str = "id",
    sortDesc: bool = False,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=100, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "brandProcesses",
        auth.workspace_id,
        filters={
            "brandId": brandId,
            "processId": processId,
            "active": active,
            "assignmentMode": assignmentMode,
        },
        sort_by=sortBy,
        sort_desc=sortDesc,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.post("/brand-processes", response_model=BrandProcessResponse, status_code=status.HTTP_201_CREATED, tags=["brand-processes"])
def create_brand_process(
    payload: BrandProcessCreate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.create_brand_process(repo, auth.workspace_id, auth.actor_id, payload.model_dump())


@router.get("/brand-processes/{bp_id}", response_model=BrandProcessResponse, tags=["brand-processes"])
def get_brand_process(
    bp_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.get_entity(repo, "brandProcesses", bp_id, auth.workspace_id, "Brand process")


@router.patch("/brand-processes/{bp_id}", response_model=BrandProcessResponse, tags=["brand-processes"])
def update_brand_process(
    bp_id: str,
    payload: BrandProcessUpdate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.update_brand_process(
        repo, auth.workspace_id, auth.actor_id, bp_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/brand-processes/{bp_id}", response_model=BrandProcessResponse, tags=["brand-processes"])
def delete_brand_process(
    bp_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.archive_brand_process(repo, auth.workspace_id, auth.actor_id, bp_id)


# ---------------------------------------------------------------------------
# Allocations
# ---------------------------------------------------------------------------
@router.get("/allocations", response_model=PaginatedResponse[AllocationResponse], tags=["allocations"])
def list_allocations(
    employeeId: str | None = None,
    brandProcessId: str | None = None,
    allocationType: str | None = None,
    active: bool | None = None,
    sortBy: str = "id",
    sortDesc: bool = False,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=100, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "allocations",
        auth.workspace_id,
        filters={
            "employeeId": employeeId,
            "brandProcessId": brandProcessId,
            "allocationType": allocationType,
            "active": active,
        },
        sort_by=sortBy,
        sort_desc=sortDesc,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.post("/allocations", response_model=AllocationResponse, status_code=status.HTTP_201_CREATED, tags=["allocations"])
def create_allocation(
    payload: AllocationCreate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.create_allocation(repo, auth.workspace_id, auth.actor_id, payload.model_dump())


@router.get("/allocations/{alloc_id}", response_model=AllocationResponse, tags=["allocations"])
def get_allocation(
    alloc_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.get_entity(repo, "allocations", alloc_id, auth.workspace_id, "Allocation")


@router.patch("/allocations/{alloc_id}", response_model=AllocationResponse, tags=["allocations"])
def update_allocation(
    alloc_id: str,
    payload: AllocationUpdate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.update_allocation(
        repo, auth.workspace_id, auth.actor_id, alloc_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/allocations/{alloc_id}", response_model=AllocationResponse, tags=["allocations"])
def delete_allocation(
    alloc_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.archive_allocation(repo, auth.workspace_id, auth.actor_id, alloc_id)


# ---------------------------------------------------------------------------
# Absences
# ---------------------------------------------------------------------------
@router.get("/absences", response_model=PaginatedResponse[AbsenceResponse], tags=["absences"])
def list_absences(
    employeeId: str | None = None,
    absenceType: str | None = None,
    statusFilter: str | None = Query(default=None, alias="status"),
    sortBy: str = "startDate",
    sortDesc: bool = False,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=100, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "absences",
        auth.workspace_id,
        filters={
            "employeeId": employeeId,
            "absenceType": absenceType,
            "status": statusFilter,
        },
        sort_by=sortBy,
        sort_desc=sortDesc,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}


@router.post("/absences", response_model=AbsenceResponse, status_code=status.HTTP_201_CREATED, tags=["absences"])
def create_absence(
    payload: AbsenceCreate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.create_absence(repo, auth.workspace_id, auth.actor_id, payload.model_dump())


@router.get("/absences/{abs_id}", response_model=AbsenceResponse, tags=["absences"])
def get_absence(
    abs_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.get_entity(repo, "absences", abs_id, auth.workspace_id, "Absence")


@router.patch("/absences/{abs_id}", response_model=AbsenceResponse, tags=["absences"])
def update_absence(
    abs_id: str,
    payload: AbsenceUpdate,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.update_absence(
        repo, auth.workspace_id, auth.actor_id, abs_id, payload.model_dump(exclude_unset=True)
    )


@router.delete("/absences/{abs_id}", response_model=AbsenceResponse, tags=["absences"])
def delete_absence(
    abs_id: str,
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    return svc.cancel_absence(repo, auth.workspace_id, auth.actor_id, abs_id)


# ---------------------------------------------------------------------------
# Audit Events
# ---------------------------------------------------------------------------
@router.get("/audit-events", response_model=PaginatedResponse[AuditEventResponse], tags=["audit-events"])
def list_audit_events(
    entityType: str | None = None,
    entityId: str | None = None,
    action: str | None = None,
    page: int = Query(default=1, ge=1),
    pageSize: int = Query(default=50, ge=1, le=200),
    auth: AuthContext = Depends(get_auth_context),
    repo: BaseRepository = Depends(get_repository),
):
    items, total = repo.query(
        "auditEvents",
        auth.workspace_id,
        filters={"entityType": entityType, "entityId": entityId, "action": action},
        sort_by="timestamp",
        sort_desc=True,
        page=page,
        page_size=pageSize,
    )
    return {"items": items, "total": total, "page": page, "pageSize": pageSize}
