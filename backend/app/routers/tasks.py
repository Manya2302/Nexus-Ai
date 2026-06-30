from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from sqlalchemy.orm import selectinload
from typing import List, Optional
import datetime

from ..database import get_db
from ..models import Task, Plan, User, ExecutionLog
from ..schemas import TaskResponse, TaskUpdate, ExecutionLogResponse
from ..routers.auth import get_current_user

router = APIRouter(prefix="/tasks", tags=["Tasks & Execution Plans"])

@router.get("/", response_model=List[TaskResponse])
def get_user_tasks(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Get all tasks and active plans for the current authenticated user.
    """
    # Use selectinload to eagerly load the plans relationship and prevent lazy loading issues
    tasks = db.query(Task).filter(Task.user_id == current_user.id).options(selectinload(Task.plans)).order_by(Task.created_at.desc()).all()
    return tasks

@router.get("/{task_id}", response_model=TaskResponse)
def get_task_details(task_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Get details of a specific task.
    """
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
    return task

@router.put("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: int, 
    task_update: TaskUpdate, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    """
    Update a task's details or overall status.
    """
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
        
    update_data = task_update.model_dump(exclude_unset=True)
    for key, value in update_data.items():
        setattr(task, key, value)
        
    db.commit()
    db.refresh(task)
    return task

@router.put("/plans/{plan_id}/step")
def update_plan_step(
    plan_id: int,
    step_id: int,
    status: str, # "pending", "in_progress", "completed", "failed"
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Updates the status of a specific step inside an execution plan.
    Useful for simulating real-time multi-agent execution status updates.
    """
    plan = db.query(Plan).filter(Plan.id == plan_id).first()
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
        
    # Verify ownership through task
    task = db.query(Task).filter(Task.id == plan.task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=403, detail="Not authorized to access this plan")
        
    # Update status of step_id
    steps = list(plan.steps)
    updated = False
    for step in steps:
        if step.get("id") == step_id:
            step["status"] = status
            updated = True
            break
            
    if not updated:
        raise HTTPException(status_code=404, detail=f"Step with id {step_id} not found in plan")
        
    # Re-save plan steps
    plan.steps = steps
    
    # Check if all steps are completed, if so, automatically update parent task status to 'Completed'
    all_completed = all(step.get("status") == "completed" for step in steps)
    any_failed = any(step.get("status") == "failed" for step in steps)
    
    old_status = task.status
    if all_completed:
        task.status = "Completed"
        task.progress_percentage = 100
        task.completed_at = datetime.datetime.utcnow()
    elif any_failed:
        task.status = "Failed"
        task.progress_percentage = 100
        task.completed_at = datetime.datetime.utcnow()
    else:
        task.status = "Executing"
        # Calculate dynamic progress percentage
        completed_steps = sum(1 for step in steps if step.get("status") == "completed")
        task.progress_percentage = int(20 + (completed_steps / len(steps)) * 70)
        
    task.updated_at = datetime.datetime.utcnow()
    
    # Log the step status transition in the ExecutionLogs
    log_msg = f"Step #{step_id} status updated manually to '{status}'. Task status updated from '{old_status}' to '{task.status}'."
    log = ExecutionLog(
        task_id=task.id,
        event_type="step_updated",
        message=log_msg
    )
    db.add(log)
    db.commit()
    return {"status": "success", "steps": steps, "task_status": task.status}

@router.get("/{task_id}/logs", response_model=List[ExecutionLogResponse])
def get_task_logs(
    task_id: int, 
    db: Session = Depends(get_db), 
    current_user: User = Depends(get_current_user)
):
    """
    Get all execution logs for a specific task.
    """
    # Verify ownership of task
    task = db.query(Task).filter(Task.id == task_id, Task.user_id == current_user.id).first()
    if not task:
        raise HTTPException(status_code=404, detail="Task not found")
        
    logs = db.query(ExecutionLog).filter(ExecutionLog.task_id == task_id).order_by(ExecutionLog.timestamp.asc()).all()
    return logs
