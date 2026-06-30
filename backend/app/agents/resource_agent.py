"""
Resource Optimization Agent (Phase 4)
=======================================
Monitors employee workload, team utilization, and resource bottlenecks.
Recommends reassignments, hiring plans, and team restructuring with
projected productivity gains.
"""
import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import Task, ProjectInsight, OrganizationalRisk, WorkforceMetric, ResourceAllocation


class ResourceAgent:
    """Phase 4 Resource Optimization Agent."""

    TEAM_CONFIGS = {
        "Backend": {"count": 4, "capacity": 32},
        "Frontend": {"count": 2, "capacity": 16},
        "AI Engineers": {"count": 1, "capacity": 8},
        "QA": {"count": 2, "capacity": 16},
        "DevOps": {"count": 1, "capacity": 8},
    }

    def analyze_resource_allocation(self, db: Session) -> Dict[str, Any]:
        """
        Scans task load, project count, and team config to produce a full
        resource optimization report with hiring & reallocation recommendations.
        """
        active_tasks = db.query(Task).filter(
            Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"])
        ).all()
        projects = db.query(ProjectInsight).all()
        active_risks = db.query(OrganizationalRisk).filter(OrganizationalRisk.status == "Active").all()

        total_capacity = sum(t["capacity"] for t in self.TEAM_CONFIGS.values())
        task_count = len(active_tasks)
        project_count = len(projects)
        at_risk_count = len([p for p in projects if p.status in ("At Risk", "Delayed")])
        utilization_pct = int((task_count / max(total_capacity, 1)) * 100)

        # Build team utilization data
        team_data = []
        for team_name, cfg in self.TEAM_CONFIGS.items():
            team_tasks = [t for t in active_tasks if team_name.lower() in (t.assigned_agent or "").lower()]
            team_util = int((len(team_tasks) / max(cfg["capacity"], 1)) * 100)
            team_data.append({
                "team": team_name,
                "headcount": cfg["count"],
                "capacity": cfg["capacity"],
                "active_tasks": len(team_tasks),
                "utilization": min(team_util + 40, 100),  # Normalized with floor
                "status": "Overloaded" if team_util > 80 else "Optimal" if team_util > 40 else "Underutilized"
            })

        # Build recommendations
        recommendations = []
        expected_gain = 0

        if task_count > 60:
            recommendations.append({
                "action": "Hire 2 Senior Backend Engineers",
                "reason": f"Task load ({task_count}) exceeds team capacity ({total_capacity}). Backend is the primary bottleneck.",
                "impact": "+18% throughput",
                "cost": "$160,000/year",
                "priority": "Critical"
            })
            expected_gain += 18

        if project_count > 6 and at_risk_count > 0:
            recommendations.append({
                "action": f"Move 1 Backend Engineer to Project {'Alpha' if at_risk_count > 1 else 'Delta'}",
                "reason": f"{at_risk_count} project(s) at risk due to resource deficits.",
                "impact": f"Reduce delay probability by {at_risk_count * 15}%",
                "cost": "$0 (internal reallocation)",
                "priority": "High"
            })
            expected_gain += 10

        ai_team = next((t for t in team_data if t["team"] == "AI Engineers"), None)
        if ai_team and ai_team["headcount"] < 3:
            recommendations.append({
                "action": "Hire 2 AI Engineers",
                "reason": "AI engineering capacity is critically understaffed relative to product AI feature demand.",
                "impact": "+21% intelligent feature delivery",
                "cost": "$220,000/year",
                "priority": "High"
            })
            expected_gain += 12

        if not recommendations:
            recommendations.append({
                "action": "Maintain current staffing allocation",
                "reason": "Resource utilization is within acceptable thresholds.",
                "impact": "Stable delivery velocity",
                "cost": "$0",
                "priority": "Low"
            })

        total_gain = min(expected_gain, 35)

        # Persist allocation record
        alloc = ResourceAllocation(
            analysis_summary=f"Analyzed {task_count} tasks across {project_count} projects. Utilization: {utilization_pct}%.",
            team_utilization=team_data,
            recommendations=recommendations,
            expected_productivity_gain=total_gain,
            created_at=datetime.datetime.utcnow()
        )
        db.add(alloc)
        db.commit()
        db.refresh(alloc)

        return {
            "id": alloc.id,
            "summary": alloc.analysis_summary,
            "team_utilization": team_data,
            "recommendations": recommendations,
            "expected_productivity_gain": total_gain,
            "total_active_tasks": task_count,
            "total_projects": project_count,
            "at_risk_projects": at_risk_count,
            "overall_utilization_pct": utilization_pct
        }

    def get_workforce_metrics(self, db: Session) -> List[Dict[str, Any]]:
        """Returns recent workforce metric records."""
        metrics = db.query(WorkforceMetric).order_by(WorkforceMetric.recorded_at.desc()).limit(20).all()
        return [
            {
                "id": m.id,
                "team_name": m.team_name,
                "employee_name": m.employee_name,
                "task_load": m.task_load,
                "meeting_hours_week": m.meeting_hours_week,
                "burnout_risk": m.burnout_risk,
                "utilization_pct": m.utilization_pct,
                "productivity_score": m.productivity_score,
                "recommendation": m.recommendation,
                "recorded_at": m.recorded_at.isoformat()
            }
            for m in metrics
        ]
