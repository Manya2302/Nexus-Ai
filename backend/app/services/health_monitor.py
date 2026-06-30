"""
Agent Health Monitor
=====================
Tracks per-agent execution metrics, success rates, and failure patterns.
Updates AgentHealthMetric records after every agent action.
"""
import datetime
from sqlalchemy.orm import Session
from ..models import AgentHealthMetric


def record_execution(
    db: Session,
    agent_name: str,
    success: bool,
    execution_time_ms: int,
    error_message: str = None
):
    """Record a single agent execution and update rolling metrics."""
    metric = db.query(AgentHealthMetric).filter(AgentHealthMetric.agent_name == agent_name).first()
    
    if not metric:
        metric = AgentHealthMetric(agent_name=agent_name)
        db.add(metric)
    
    metric.total_executions += 1
    metric.total_execution_time_ms += execution_time_ms
    metric.last_execution_at = datetime.datetime.utcnow()
    metric.updated_at = datetime.datetime.utcnow()
    
    if success:
        metric.successful_executions += 1
        metric.last_success_at = datetime.datetime.utcnow()
    else:
        metric.failed_executions += 1
        metric.last_error = error_message
    
    # Recalculate averages
    if metric.total_executions > 0:
        metric.avg_execution_time_ms = metric.total_execution_time_ms / metric.total_executions
        metric.success_rate = (metric.successful_executions / metric.total_executions) * 100
    
    db.commit()
    return metric


def get_all_metrics(db: Session):
    """Get health metrics for all tracked agents."""
    return db.query(AgentHealthMetric).all()


def get_agent_metric(db: Session, agent_name: str):
    """Get health metrics for a specific agent."""
    return db.query(AgentHealthMetric).filter(AgentHealthMetric.agent_name == agent_name).first()


def seed_agent_metrics(db: Session, agent_names: list):
    """Ensure metric rows exist for all known agents."""
    for name in agent_names:
        existing = db.query(AgentHealthMetric).filter(AgentHealthMetric.agent_name == name).first()
        if not existing:
            db.add(AgentHealthMetric(agent_name=name))
    db.commit()
