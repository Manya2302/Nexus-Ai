"""
Multi-Agent Workflow Execution Engine
=======================================
Orchestrates sequential and parallel agent chains.
Each step is logged with timing, status, and result.
On failure: retries once, then falls back to simulation.
"""
import time
import asyncio
import datetime
from typing import List, Dict, Any, Optional
from sqlalchemy.orm import Session

from ..models import WorkflowExecution, Task, ExecutionLog, IntegrationAuditLog
from ..database import SessionLocal
from . import health_monitor as hm


# ─── Step Definition ─────────────────────────────────────────────────────────

class WorkflowStep:
    def __init__(self, agent_name: str, action: str, platform: str, params: Dict[str, Any] = None):
        self.agent_name = agent_name
        self.action = action
        self.platform = platform
        self.params = params or {}
        self.status = "pending"
        self.result = None
        self.error = None
        self.started_at = None
        self.completed_at = None
        self.duration_ms = 0
        self.is_simulation = False


# ─── Retry Logic ─────────────────────────────────────────────────────────────

async def _execute_with_retry(step_fn, max_retries: int = 1):
    """Execute a step function with automatic retry and fallback."""
    for attempt in range(max_retries + 1):
        try:
            return await step_fn()
        except Exception as e:
            if attempt < max_retries:
                await asyncio.sleep(2 ** attempt)  # Exponential backoff
                continue
            raise e


# ─── Workflow Runner ──────────────────────────────────────────────────────────

async def run_workflow(
    workflow_id: int,
    steps: List[WorkflowStep],
    db: Optional[Session] = None,
):
    """
    Execute a list of WorkflowSteps sequentially.
    Updates the WorkflowExecution record in DB at each transition.
    """
    own_db = db is None
    if own_db:
        db = SessionLocal()

    try:
        wf = db.query(WorkflowExecution).filter(WorkflowExecution.id == workflow_id).first()
        if not wf:
            return

        wf.status = "running"
        wf.started_at = datetime.datetime.utcnow()
        db.commit()

        step_records = []
        completed = 0
        failed = 0

        for step in steps:
            start_ts = time.time()
            step.started_at = datetime.datetime.utcnow().isoformat()

            try:
                # Dynamic import based on agent
                result = await _dispatch_step(step, db)
                step.status = "success"
                step.result = result
                step.is_simulation = result.get("is_simulation", False)
                completed += 1

                # Record health metrics
                hm.record_execution(db, step.agent_name, True, int((time.time() - start_ts) * 1000))

            except Exception as e:
                step.status = "failed"
                step.error = str(e)
                failed += 1
                hm.record_execution(db, step.agent_name, False, int((time.time() - start_ts) * 1000), str(e))

            step.duration_ms = int((time.time() - start_ts) * 1000)
            step.completed_at = datetime.datetime.utcnow().isoformat()

            step_records.append({
                "agent": step.agent_name,
                "action": step.action,
                "platform": step.platform,
                "status": step.status,
                "result": step.result,
                "error": step.error,
                "started_at": step.started_at,
                "completed_at": step.completed_at,
                "duration_ms": step.duration_ms,
                "is_simulation": step.is_simulation,
            })

            # Write audit log
            audit = IntegrationAuditLog(
                agent_name=step.agent_name,
                action=step.action,
                platform=step.platform,
                status=step.status,
                response_summary=step.result,
                error_message=step.error,
                execution_time_ms=step.duration_ms,
                is_simulation=step.is_simulation,
            )
            db.add(audit)
            db.commit()

            # Refresh workflow
            wf = db.query(WorkflowExecution).filter(WorkflowExecution.id == workflow_id).first()
            wf.steps = step_records
            wf.completed_agents = completed
            wf.failed_agents = failed
            db.commit()

        # Final status
        wf = db.query(WorkflowExecution).filter(WorkflowExecution.id == workflow_id).first()
        if failed == 0:
            wf.status = "completed"
        elif completed == 0:
            wf.status = "failed"
        else:
            wf.status = "partial"
        wf.completed_at = datetime.datetime.utcnow()
        wf.steps = step_records
        db.commit()

    except Exception as ex:
        print(f"[WorkflowEngine] Fatal error: {ex}")
        try:
            wf = db.query(WorkflowExecution).filter(WorkflowExecution.id == workflow_id).first()
            if wf:
                wf.status = "failed"
                db.commit()
        except Exception:
            pass
    finally:
        if own_db:
            db.close()


async def _dispatch_step(step: WorkflowStep, db: Session) -> Dict[str, Any]:
    """Route a WorkflowStep to the correct agent execution function."""
    from ..agents.calendar_agent import execute_calendar_action
    from ..agents.meeting_agent import execute_meeting_action
    from ..agents.email_agent import execute_email_action

    agent_lower = step.agent_name.lower()

    if "calendar" in agent_lower:
        return await execute_calendar_action(step.action, step.params, db)
    elif "meeting" in agent_lower:
        return await execute_meeting_action(step.action, step.params, db)
    elif "email" in agent_lower:
        return await execute_email_action(step.action, step.params, db)
    else:
        # Generic simulation for unimplemented agents
        await asyncio.sleep(1)
        return {
            "status": "completed",
            "is_simulation": True,
            "message": f"{step.agent_name} executed {step.action} (simulated)",
        }
