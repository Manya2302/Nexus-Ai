"""
Enterprise Health Engine (Phase 4)
====================================
Calculates the overall Organizational Health Score (0-100) across:
Project Health, Resource Health, Communication Health,
Operational Health, Execution Health, Risk Health.
Also generates the daily Executive Briefing.
"""
import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import (
    Task, Integration, AgentHealthMetric, OrganizationalRisk,
    ProjectInsight, OrganizationalDecision, OrganizationalHealth,
    ExecutiveBriefing
)


class HealthEngine:
    """Calculates enterprise health score and generates executive briefings."""

    def calculate_health_score(self, db: Session) -> Dict[str, Any]:
        active_tasks = db.query(Task).filter(Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"])).count()
        completed_tasks = db.query(Task).filter(Task.status == "Completed").count()
        failed_tasks = db.query(Task).filter(Task.status == "Failed").count()
        active_risks = db.query(OrganizationalRisk).filter(OrganizationalRisk.status == "Active").all()
        critical_risks = [r for r in active_risks if r.level == "Critical"]
        projects = db.query(ProjectInsight).all()
        at_risk_projects = [p for p in projects if p.status in ("At Risk", "Delayed")]
        integrations = db.query(Integration).all()
        failed_integrations = [i for i in integrations if i.status in ("disconnected", "error")]
        agents = db.query(AgentHealthMetric).all()
        degraded_agents = [a for a in agents if a.success_rate < 80.0 and a.total_executions > 5]

        total_tasks = max(completed_tasks + failed_tasks + 1, 1)

        # Component scores (0-100)
        execution_health = min(100, int((completed_tasks / total_tasks) * 100)) if total_tasks > 0 else 85
        risk_health = max(0, 100 - (len(active_risks) * 8) - (len(critical_risks) * 15))
        project_health = max(0, 100 - (len(at_risk_projects) / max(len(projects), 1)) * 60)
        resource_health = max(0, 100 - max(0, (active_tasks - 40)) * 0.5)
        communication_health = max(0, 100 - (len(failed_integrations) * 20))
        operational_health = max(0, 100 - (len(degraded_agents) * 18))

        overall = int(
            execution_health * 0.20 +
            risk_health * 0.20 +
            project_health * 0.20 +
            resource_health * 0.15 +
            communication_health * 0.15 +
            operational_health * 0.10
        )
        overall = max(0, min(100, overall))

        status = "Excellent" if overall >= 85 else "Healthy" if overall >= 70 else "At Risk" if overall >= 50 else "Critical"

        components = {
            "execution_health": int(execution_health),
            "risk_health": int(risk_health),
            "project_health": int(project_health),
            "resource_health": int(resource_health),
            "communication_health": int(communication_health),
            "operational_health": int(operational_health)
        }

        record = OrganizationalHealth(
            overall_score=overall,
            status=status,
            component_scores=components,
            calculated_at=datetime.datetime.utcnow()
        )
        db.add(record)
        db.commit()
        db.refresh(record)

        return {
            "id": record.id,
            "overall_score": overall,
            "status": status,
            "components": components,
            "calculated_at": record.calculated_at.isoformat()
        }

    def generate_executive_briefing(self, db: Session) -> Dict[str, Any]:
        health = self.calculate_health_score(db)
        active_risks = db.query(OrganizationalRisk).filter(OrganizationalRisk.status == "Active").order_by(OrganizationalRisk.score.desc()).all()
        projects = db.query(ProjectInsight).all()
        at_risk = [p for p in projects if p.status in ("At Risk", "Delayed")]
        pending_decisions = db.query(OrganizationalDecision).filter(OrganizationalDecision.status == "Proposed").order_by(OrganizationalDecision.created_at.desc()).all()
        active_tasks = db.query(Task).filter(Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"])).count()

        key_risks = [{"title": r.title, "level": r.level, "score": r.score, "recommendation": r.recommendation} for r in active_risks[:3]]
        critical_decisions = [{"title": d.title, "category": d.category, "confidence": d.confidence_score} for d in pending_decisions[:3]]
        resource_issues = []
        if active_tasks > 60:
            resource_issues.append(f"Engineering task backlog critical: {active_tasks} active tasks vs 80-task capacity baseline.")
        project_delays = [{"name": p.project_name, "status": p.status, "risk_score": p.risk_score} for p in at_risk]

        growth_opps = []
        if health["overall_score"] > 75:
            growth_opps.append("Strong execution health creates capacity for strategic expansion initiative.")
        if not at_risk:
            growth_opps.append("All projects on track — favorable window to accelerate roadmap features.")

        upcoming_deadlines = [
            {"item": p.project_name, "due": (datetime.date.today() + datetime.timedelta(days=30)).isoformat()}
            for p in projects[:2]
        ]

        summary = (
            f"Organization health score: {health['overall_score']}/100 ({health['status']}). "
            f"{len(key_risks)} active risk(s) require attention. "
            f"{len(at_risk)} project(s) at risk of delay. "
            f"{len(pending_decisions)} decision(s) awaiting approval."
        )

        briefing = ExecutiveBriefing(
            health_score=health["overall_score"],
            health_status=health["status"],
            key_risks=key_risks,
            critical_decisions=critical_decisions,
            resource_issues=resource_issues,
            project_delays=project_delays,
            growth_opportunities=growth_opps,
            upcoming_deadlines=upcoming_deadlines,
            executive_summary=summary,
            generated_at=datetime.datetime.utcnow()
        )
        db.add(briefing)
        db.commit()
        db.refresh(briefing)

        return {
            "id": briefing.id,
            "health_score": health["overall_score"],
            "health_status": health["status"],
            "health_components": health["components"],
            "key_risks": key_risks,
            "critical_decisions": critical_decisions,
            "resource_issues": resource_issues,
            "project_delays": project_delays,
            "growth_opportunities": growth_opps,
            "upcoming_deadlines": upcoming_deadlines,
            "executive_summary": summary,
            "generated_at": briefing.generated_at.isoformat()
        }
