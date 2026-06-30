"""
Audit Logs Router
==================
Query and export the integration audit trail and agent health metrics.
"""
import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from pydantic import BaseModel

from ..database import get_db
from ..models import IntegrationAuditLog, AgentHealthMetric, User
from ..routers.auth import get_current_user
from ..services import health_monitor as hm

router = APIRouter(prefix="/audit", tags=["Audit & Compliance"])


class AuditLogResponse(BaseModel):
    id: int
    integration_id: Optional[int]
    task_id: Optional[int]
    agent_name: str
    action: str
    platform: str
    status: str
    request_summary: Optional[dict]
    response_summary: Optional[dict]
    error_message: Optional[str]
    execution_time_ms: Optional[int]
    is_simulation: bool
    timestamp: datetime.datetime

    class Config:
        from_attributes = True


class AgentHealthResponse(BaseModel):
    id: int
    agent_name: str
    total_executions: int
    successful_executions: int
    failed_executions: int
    avg_execution_time_ms: float
    success_rate: float
    last_execution_at: Optional[datetime.datetime]
    last_success_at: Optional[datetime.datetime]
    last_error: Optional[str]
    updated_at: datetime.datetime

    class Config:
        from_attributes = True


@router.get("/logs", response_model=List[AuditLogResponse])
def get_audit_logs(
    limit: int = Query(50, le=500),
    offset: int = Query(0, ge=0),
    agent_name: Optional[str] = None,
    platform: Optional[str] = None,
    status: Optional[str] = None,
    is_simulation: Optional[bool] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Query the audit log with optional filters.
    Supports pagination, agent filter, platform filter, and simulation flag.
    """
    q = db.query(IntegrationAuditLog)
    if agent_name:
        q = q.filter(IntegrationAuditLog.agent_name.ilike(f"%{agent_name}%"))
    if platform:
        q = q.filter(IntegrationAuditLog.platform.ilike(f"%{platform}%"))
    if status:
        q = q.filter(IntegrationAuditLog.status == status)
    if is_simulation is not None:
        q = q.filter(IntegrationAuditLog.is_simulation == is_simulation)

    return q.order_by(IntegrationAuditLog.timestamp.desc()).offset(offset).limit(limit).all()


@router.get("/stats")
def get_audit_stats(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get aggregate stats: total actions, success rate, top agents."""
    total = db.query(IntegrationAuditLog).count()
    success = db.query(IntegrationAuditLog).filter(IntegrationAuditLog.status == "success").count()
    failed = db.query(IntegrationAuditLog).filter(IntegrationAuditLog.status == "failed").count()
    simulated = db.query(IntegrationAuditLog).filter(IntegrationAuditLog.is_simulation == True).count()
    real = total - simulated

    return {
        "total_actions": total,
        "successful": success,
        "failed": failed,
        "simulated": simulated,
        "real_executions": real,
        "success_rate": round((success / total * 100), 1) if total > 0 else 0,
    }


@router.get("/agents/health", response_model=List[AgentHealthResponse])
def get_agent_health(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get health metrics for all tracked agents."""
    return hm.get_all_metrics(db)


@router.get("/agents/health/{agent_name}")
def get_single_agent_health(
    agent_name: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get detailed health metrics for a specific agent."""
    metric = hm.get_agent_metric(db, agent_name)
    if not metric:
        return {"agent_name": agent_name, "message": "No execution data yet for this agent."}
    return metric
