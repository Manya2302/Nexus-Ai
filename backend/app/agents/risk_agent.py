"""
Risk Intelligence Agent
=======================
Predicts future organizational problems and calculates risk scores (0-100).
Monitors task loads, project delays, budget overruns, and resource conflicts.
"""
import datetime
from typing import List, Dict, Any
from sqlalchemy.orm import Session
from ..models import OrganizationalRisk, Task, Integration, AgentHealthMetric

class RiskAgent:
    def __init__(self):
        pass

    def calculate_risk_level(self, score: int) -> str:
        if score < 25:
            return "Low"
        elif score < 50:
            return "Medium"
        elif score < 75:
            return "High"
        else:
            return "Critical"

    async def scan_organizational_risks(self, db: Session) -> List[OrganizationalRisk]:
        """
        Scans the system database state to dynamically detect and score risks:
        1. Task Overload: Counts active tasks. If too high relative to standard capacity, triggers high risk.
        2. Integration Bottlenecks: Checks for disconnected/error integration states (Communication Gap).
        3. High Agent Failure: Checks agent health metrics for failure rates > 20% (Operational/Technical risk).
        """
        # Clear existing active risks to prevent duplication and rebuild a fresh prediction set
        db.query(OrganizationalRisk).filter(OrganizationalRisk.status == "Active").delete()
        db.commit()

        new_risks = []

        # 1. Check active task count (Task Overload / Resource Conflict)
        active_tasks_count = db.query(Task).filter(Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"])).count()
        # Simulated team capacity baseline
        team_capacity = 80
        if active_tasks_count > team_capacity:
            utilization = int((active_tasks_count / team_capacity) * 100)
            score = min(utilization - 20, 100)
            risk = OrganizationalRisk(
                title="Engineering Team Task Overload",
                description=f"Active tasks ({active_tasks_count}) exceed standard team capacity ({team_capacity}). Current utilization is at {utilization}%.",
                category="Task Overload",
                score=score,
                level=self.calculate_risk_level(score),
                status="Active",
                affected_team="Engineering Team Alpha",
                recommendation="Reallocate low-priority backlog tasks to Team Beta or pause incoming sprints.",
                prediction="Burnout risk likely to trigger a 20% drop in velocity within the next sprint.",
                future_risk_probability=85 if utilization > 120 else 60,
                created_at=datetime.datetime.utcnow()
            )
            new_risks.append(risk)
            db.add(risk)

        # 2. Check Integration Hub health (Communication / Meeting Bottlenecks)
        failed_integrations = db.query(Integration).filter(Integration.status.in_(["disconnected", "error"])).all()
        if failed_integrations:
            score = 30 + (10 * len(failed_integrations))
            score = min(score, 95)
            names = ", ".join([i.name for i in failed_integrations])
            risk = OrganizationalRisk(
                title="Enterprise Integration Interruptions",
                description=f"Critical business integrations ({names}) are currently disconnected or showing connection errors, blocking automated communications.",
                category="Communication Gap",
                score=score,
                level=self.calculate_risk_level(score),
                status="Active",
                affected_team="Operations & IT",
                recommendation="Re-authenticate OAuth credentials for the affected platforms in the Integration Hub.",
                prediction="Project delay probability 78% within next 30 days due to blocked communications.",
                future_risk_probability=78,
                created_at=datetime.datetime.utcnow()
            )
            new_risks.append(risk)
            db.add(risk)

        # 3. Check Agent Health Metrics (Agent Utilization / Task Overload)
        unhealthy_metrics = db.query(AgentHealthMetric).all()
        for metric in unhealthy_metrics:
            if metric.total_executions > 5 and metric.success_rate < 80.0:
                score = int(100 - metric.success_rate)
                risk = OrganizationalRisk(
                    title=f"Operational Degradation: {metric.agent_name}",
                    description=f"Execution success rate for '{metric.agent_name}' has fallen to {metric.success_rate}%. Errors: {metric.last_error or 'None logged'}.",
                    category="Technical Risk",
                    score=score,
                    level=self.calculate_risk_level(score),
                    status="Active",
                    affected_team="AI Agent Platform Support",
                    recommendation="Review agent prompt templates and error logs. Verify API permissions.",
                    prediction="Complete agent failure expected within 48 hours if unmitigated.",
                    future_risk_probability=90,
                    created_at=datetime.datetime.utcnow()
                )
                new_risks.append(risk)
                db.add(risk)

        # Seed default project delay if database is empty
        if not new_risks:
            risk = OrganizationalRisk(
                title="Project Phoenix Deadline Delay",
                description="Crucial project milestone 'Core Backend Services' is tracking 2 weeks behind schedule due to unresolved technical dependencies.",
                category="Project Delay",
                score=65,
                level="High",
                status="Active",
                affected_team="Backend Core Alpha",
                recommendation="Shift two developers from Product Beta to focus exclusively on solving core backend testing defects.",
                prediction="Launch delay probability 85% within next 14 days without resource intervention.",
                future_risk_probability=85,
                created_at=datetime.datetime.utcnow()
            )
            new_risks.append(risk)
            db.add(risk)

        db.commit()
        return new_risks
