"""
Autonomous Optimization Agent (Phase 5)
=========================================
Continuously identifies bottlenecks, overloaded teams, unused resources,
and inefficient processes. Generates optimization recommendations
and tracks outcomes.
"""
import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import Task, AgentHealthMetric, ProjectInsight, WorkforceMetric, OptimizationHistory


class OptimizationAgent:
    """Phase 5 Autonomous Optimization Agent — continuous efficiency improvement."""

    TEAM_CAPACITY = {
        "Backend": 32, "Frontend": 16, "AI/ML": 8, "QA": 16, "DevOps": 8
    }

    def run_optimization_scan(self, db: Session) -> Dict[str, Any]:
        active_tasks = db.query(Task).filter(
            Task.status.in_(["Planning","Assigned","Executing","Waiting"])
        ).all()
        agents = db.query(AgentHealthMetric).all()
        projects = db.query(ProjectInsight).all()
        last_workforce = db.query(WorkforceMetric).filter(
            WorkforceMetric.employee_name == "Team Aggregate"
        ).all()

        bottlenecks = []
        optimizations = []
        total_expected_gain = 0

        # 1. Check agent performance bottlenecks
        for agent in agents:
            if agent.total_executions > 3 and agent.success_rate < 85:
                bottlenecks.append({
                    "type": "Agent Performance",
                    "entity": agent.agent_name,
                    "current_state": f"{agent.success_rate:.1f}% success rate",
                    "threshold": "85% minimum",
                    "severity": "High"
                })
                optimizations.append({
                    "action": f"Restart and retune {agent.agent_name}",
                    "type": "Operational",
                    "expected_gain": "8% reliability improvement",
                    "effort": "Low",
                    "approval_level": "Manager",
                    "auto_executable": True
                })
                total_expected_gain += 5

        # 2. Task distribution imbalance
        total_task_count = len(active_tasks)
        if total_task_count > 50:
            bottlenecks.append({
                "type": "Task Overload",
                "entity": "Engineering Teams",
                "current_state": f"{total_task_count} active tasks",
                "threshold": "50 recommended",
                "severity": "Medium"
            })
            optimizations.append({
                "action": "Redistribute 15% of Backend tasks to QA and DevOps teams",
                "type": "Resource",
                "expected_gain": "+11% overall velocity",
                "effort": "Low",
                "approval_level": "Manager",
                "auto_executable": False
            })
            total_expected_gain += 11

        # 3. Workforce utilization imbalances from last scan
        high_util = [w for w in last_workforce if w.utilization_pct > 85]
        low_util = [w for w in last_workforce if w.utilization_pct < 45]
        if high_util and low_util:
            bottlenecks.append({
                "type": "Utilization Imbalance",
                "entity": f"{high_util[0].team_name} overloaded / {low_util[0].team_name} underutilized",
                "current_state": f"{high_util[0].utilization_pct}% vs {low_util[0].utilization_pct}%",
                "threshold": "60-80% optimal range",
                "severity": "High"
            })
            optimizations.append({
                "action": f"Shift 2 engineers from {high_util[0].team_name} to support {low_util[0].team_name}",
                "type": "Staffing",
                "expected_gain": "+14% net productivity",
                "effort": "Medium",
                "approval_level": "Executive",
                "auto_executable": False
            })
            total_expected_gain += 9

        # 4. At-risk projects
        at_risk_projects = [p for p in projects if p.status in ("At Risk","Delayed")]
        for proj in at_risk_projects[:2]:
            bottlenecks.append({
                "type": "Project Health",
                "entity": proj.project_name,
                "current_state": f"Status: {proj.status}, Risk Score: {proj.risk_score}",
                "threshold": "Risk Score < 40",
                "severity": "High" if proj.risk_score > 60 else "Medium"
            })
            optimizations.append({
                "action": f"Assign dedicated project recovery lead to {proj.project_name}",
                "type": "Project",
                "expected_gain": "Reduce delay probability by 30%",
                "effort": "Medium",
                "approval_level": "Manager",
                "auto_executable": False
            })
            total_expected_gain += 8

        if not bottlenecks:
            bottlenecks.append({
                "type": "System Status",
                "entity": "Organization",
                "current_state": "All metrics within optimal parameters",
                "threshold": "N/A",
                "severity": "Low"
            })

        # Persist optimization records
        for opt in optimizations:
            db.add(OptimizationHistory(
                optimization_type=opt["type"].lower(),
                action_taken=opt["action"],
                expected_gain=opt["expected_gain"],
                status="Pending",
                created_at=datetime.datetime.utcnow()
            ))
        db.commit()

        optimization_score = max(0, 100 - (len(bottlenecks) * 10))
        overall_gain = min(total_expected_gain, 35)

        return {
            "optimization_score": optimization_score,
            "bottlenecks": bottlenecks,
            "optimizations": optimizations,
            "total_bottlenecks": len(bottlenecks),
            "projected_total_gain": f"+{overall_gain}%",
            "approval_required": [o for o in optimizations if not o["auto_executable"]],
            "auto_executable": [o for o in optimizations if o["auto_executable"]],
            "scanned_at": datetime.datetime.utcnow().isoformat()
        }

    def get_optimization_history(self, db: Session) -> List[Dict[str, Any]]:
        records = db.query(OptimizationHistory).order_by(OptimizationHistory.created_at.desc()).limit(20).all()
        return [
            {
                "id": r.id,
                "type": r.optimization_type,
                "action": r.action_taken,
                "expected_gain": r.expected_gain,
                "actual_gain": r.actual_gain,
                "status": r.status,
                "created_at": r.created_at.isoformat()
            }
            for r in records
        ]
