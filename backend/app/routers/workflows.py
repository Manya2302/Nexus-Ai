"""
Workflows Router
=================
Create, manage, and monitor multi-agent workflow executions.
"""
import asyncio
import datetime
from typing import List, Optional
from fastapi import APIRouter, Depends, HTTPException, BackgroundTasks
from sqlalchemy.orm import Session
from pydantic import BaseModel

from ..database import get_db
from ..models import WorkflowExecution, Task, User
from ..routers.auth import get_current_user
from ..services.workflow_engine import WorkflowStep, run_workflow

router = APIRouter(prefix="/workflows", tags=["Workflow Execution Engine"])


class WorkflowStepInput(BaseModel):
    agent_name: str
    action: str
    platform: str
    params: dict = {}


class WorkflowCreateRequest(BaseModel):
    workflow_name: str
    trigger_command: Optional[str] = None
    task_id: Optional[int] = None
    steps: List[WorkflowStepInput]


class WorkflowResponse(BaseModel):
    id: int
    workflow_name: str
    trigger_command: Optional[str]
    status: str
    total_agents: int
    completed_agents: int
    failed_agents: int
    steps: list
    started_at: Optional[datetime.datetime]
    completed_at: Optional[datetime.datetime]
    created_at: datetime.datetime

    class Config:
        from_attributes = True


@router.post("/", response_model=WorkflowResponse, status_code=201)
async def create_and_run_workflow(
    body: WorkflowCreateRequest,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Create a new multi-agent workflow and immediately start execution in the background.
    Returns the workflow record with initial status 'pending'.
    """
    wf = WorkflowExecution(
        user_id=current_user.id,
        task_id=body.task_id,
        workflow_name=body.workflow_name,
        trigger_command=body.trigger_command,
        status="pending",
        total_agents=len(body.steps),
        steps=[],
    )
    db.add(wf)
    db.commit()
    db.refresh(wf)

    # Convert request steps to WorkflowStep objects
    steps = [
        WorkflowStep(
            agent_name=s.agent_name,
            action=s.action,
            platform=s.platform,
            params=s.params
        )
        for s in body.steps
    ]

    # Run workflow in background
    background_tasks.add_task(run_workflow, wf.id, steps)

    return wf


@router.get("/", response_model=List[WorkflowResponse])
def list_workflows(
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """List all workflow executions for the current user."""
    return (
        db.query(WorkflowExecution)
        .filter(WorkflowExecution.user_id == current_user.id)
        .order_by(WorkflowExecution.created_at.desc())
        .limit(limit)
        .all()
    )


@router.get("/{workflow_id}", response_model=WorkflowResponse)
def get_workflow(
    workflow_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get detailed status of a specific workflow execution."""
    wf = db.query(WorkflowExecution).filter(
        WorkflowExecution.id == workflow_id,
        WorkflowExecution.user_id == current_user.id
    ).first()
    if not wf:
        raise HTTPException(404, "Workflow not found")
    return wf


# ─── Pre-built Workflow Templates ─────────────────────────────────────────────

@router.get("/templates/list")
def list_templates(current_user: User = Depends(get_current_user)):
    """Return pre-built workflow templates for common business use cases."""
    return [
        {
            "id": "schedule_and_notify",
            "name": "Schedule Meeting & Notify Team",
            "description": "Creates a calendar event, generates a meeting link, then emails all attendees.",
            "steps": [
                {"agent_name": "Calendar Agent", "action": "create_event", "platform": "Google Calendar"},
                {"agent_name": "Meeting Agent", "action": "create_meeting", "platform": "Google Meet"},
                {"agent_name": "Email Agent", "action": "send_email", "platform": "Gmail"},
            ],
        },
        {
            "id": "report_and_notify",
            "name": "Generate Status Report & Email Leadership",
            "description": "Pulls KPI data, generates a status report, and emails leadership.",
            "steps": [
                {"agent_name": "Analytics Agent", "action": "generate_report", "platform": "Internal"},
                {"agent_name": "Email Agent", "action": "send_email", "platform": "Gmail"},
            ],
        },
        {
            "id": "risk_brief",
            "name": "Risk Analysis & Slack Notification",
            "description": "Runs risk analysis and posts a summary to Slack.",
            "steps": [
                {"agent_name": "Decision Intelligence Agent", "action": "risk_analysis", "platform": "Internal"},
                {"agent_name": "Communication Agent", "action": "post_message", "platform": "Slack"},
            ],
        },
    ]
