"""
Workforce Intelligence Agent (Phase 4)
========================================
Monitors employee well-being: burnout, underutilization, productivity decline,
meeting overload, and work imbalance.
"""
import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import Task, AgentHealthMetric, WorkforceMetric


class WorkforceAgent:
    """Phase 4 Workforce Intelligence Agent."""

    TEAMS = [
        {"name": "Team Alpha (Backend)", "members": ["Sarah Connor", "John Chen", "Priya Sharma", "Alex Kim"], "capacity": 32},
        {"name": "Team Beta (Frontend)", "members": ["Marcus Webb", "Li Zhang"], "capacity": 16},
        {"name": "Team Gamma (AI/ML)", "members": ["Aisha Patel"], "capacity": 8},
        {"name": "QA Team", "members": ["Jordan Lee", "Sam Rivera"], "capacity": 16},
    ]

    def _burnout_level(self, task_load: int, meeting_hours: float, capacity: int) -> str:
        pressure = (task_load / max(capacity, 1)) * 70 + (meeting_hours / 40) * 30
        if pressure > 85: return "Critical"
        if pressure > 65: return "High"
        if pressure > 40: return "Medium"
        return "Low"

    def _productivity(self, task_load: int, capacity: int, burnout: str) -> int:
        base = int((capacity / max(task_load, 1)) * 80)
        deductions = {"Critical": 25, "High": 15, "Medium": 5, "Low": 0}
        return max(10, min(100, base - deductions.get(burnout, 0)))

    def scan_workforce_health(self, db: Session) -> Dict[str, Any]:
        active_tasks = db.query(Task).filter(
            Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"])
        ).count()

        workforce_report = []
        critical_alerts = []
        burnout_scores = []

        for team in self.TEAMS:
            cap = team["capacity"]
            proportional_tasks = int((cap / 80) * active_tasks) + 2
            mtg_hours = 10.0 if cap > 20 else 8.0
            burnout = self._burnout_level(proportional_tasks, mtg_hours, cap)
            productivity = self._productivity(proportional_tasks, cap, burnout)
            utilization = min(100, int((proportional_tasks / max(cap, 1)) * 100))

            if burnout in ("Critical", "High"):
                rec = f"Reduce {team['name']} workload by 20%. Reassign {max(1, proportional_tasks // 5)} tasks."
                critical_alerts.append({"team": team["name"], "burnout_risk": burnout, "recommendation": rec})
            elif utilization < 40:
                rec = f"{team['name']} is underutilized ({utilization}%). Assign backlog tasks."
            else:
                rec = f"{team['name']} is operating within healthy parameters."

            burnout_scores.append({"Critical": 4, "High": 3, "Medium": 2, "Low": 1}[burnout])

            db.add(WorkforceMetric(
                team_name=team["name"],
                employee_name="Team Aggregate",
                task_load=proportional_tasks,
                meeting_hours_week=mtg_hours,
                burnout_risk=burnout,
                utilization_pct=utilization,
                productivity_score=productivity,
                recommendation=rec,
                recorded_at=datetime.datetime.utcnow()
            ))

            per_member = proportional_tasks // max(len(team["members"]), 1)
            for member in team["members"]:
                b = self._burnout_level(per_member, mtg_hours / 2, cap // len(team["members"]))
                workforce_report.append({
                    "team": team["name"],
                    "employee": member,
                    "task_load": per_member,
                    "meeting_hours_week": round(mtg_hours / 2, 1),
                    "burnout_risk": b,
                    "utilization_pct": min(100, utilization + 5),
                    "productivity_score": self._productivity(per_member, cap // len(team["members"]), b),
                    "recommendation": rec
                })

        db.commit()
        avg_score = sum(burnout_scores) / max(len(burnout_scores), 1)
        status = "Critical" if avg_score > 3.5 else "At Risk" if avg_score > 2.5 else "Healthy"

        return {
            "org_health_status": status,
            "workforce_data": workforce_report,
            "critical_alerts": critical_alerts,
            "total_employees_monitored": sum(len(t["members"]) for t in self.TEAMS),
            "teams_at_risk": len(critical_alerts),
            "summary": f"{len(critical_alerts)} team(s) flagged high burnout risk. Status: {status}."
        }
