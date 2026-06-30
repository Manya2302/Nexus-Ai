"""
Autonomous Governance Agent (Phase 5)
=======================================
Continuously monitors compliance, security policies, approval workflows,
audit readiness, and governance standards. Generates violation reports,
governance scores, and corrective action recommendations.
"""
import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import (
    Task, Integration, AgentHealthMetric, OrganizationalRisk,
    OrganizationalDecision, WorkflowExecution,
    GovernanceEvent, PolicyViolation, GovernanceScore
)


POLICIES = [
    {
        "id": "POL-001",
        "name": "Approval Compliance",
        "description": "All strategic decisions must have documented approver.",
        "category": "Process",
        "severity": "High"
    },
    {
        "id": "POL-002",
        "name": "Integration Security",
        "description": "All enterprise integrations must maintain active auth tokens.",
        "category": "Security",
        "severity": "Critical"
    },
    {
        "id": "POL-003",
        "name": "Agent Operational Health",
        "description": "All AI agents must maintain >80% success rate.",
        "category": "Operational",
        "severity": "High"
    },
    {
        "id": "POL-004",
        "name": "Task Backlog Governance",
        "description": "Active task backlog must not exceed 120% of capacity.",
        "category": "Resource",
        "severity": "Medium"
    },
    {
        "id": "POL-005",
        "name": "Risk Response SLA",
        "description": "Critical risks must receive mitigation action within 24 hours.",
        "category": "Risk",
        "severity": "Critical"
    },
]


class GovernanceAgent:
    """Phase 5 Autonomous Governance Agent — compliance and policy enforcement."""

    def _score_component(self, violations: List, total_checks: int) -> int:
        if total_checks == 0:
            return 100
        passed = total_checks - len(violations)
        return max(0, int((passed / total_checks) * 100))

    def scan_governance(self, db: Session) -> Dict[str, Any]:
        """Full governance scan: checks all policies and produces a scored report."""
        violations = []
        events = []

        # POL-001: Decisions need approvers
        unapproved = db.query(OrganizationalDecision).filter(
            OrganizationalDecision.status == "Proposed",
            OrganizationalDecision.approved_by == None
        ).all()
        for d in unapproved[:3]:
            violations.append({
                "policy_id": "POL-001",
                "policy_name": "Approval Compliance",
                "severity": "High",
                "description": f"Decision '{d.title}' is Proposed but has no recorded approver.",
                "entity": d.title,
                "recommended_action": "Assign approver or escalate to management review.",
                "detected_at": datetime.datetime.utcnow().isoformat()
            })

        # POL-002: Disconnected integrations
        failed_integrations = db.query(Integration).filter(
            Integration.status.in_(["disconnected", "error"])
        ).all()
        for integ in failed_integrations:
            violations.append({
                "policy_id": "POL-002",
                "policy_name": "Integration Security",
                "severity": "Critical",
                "description": f"Integration '{integ.name}' is {integ.status}. Auth token may be expired.",
                "entity": integ.name,
                "recommended_action": "Re-authenticate OAuth token in Integration Hub immediately.",
                "detected_at": datetime.datetime.utcnow().isoformat()
            })

        # POL-003: Agent health
        agents = db.query(AgentHealthMetric).all()
        for agent in agents:
            if agent.total_executions > 5 and agent.success_rate < 80.0:
                violations.append({
                    "policy_id": "POL-003",
                    "policy_name": "Agent Operational Health",
                    "severity": "High",
                    "description": f"Agent '{agent.agent_name}' success rate {agent.success_rate:.1f}% is below 80% threshold.",
                    "entity": agent.agent_name,
                    "recommended_action": "Review agent logs. Restart agent and verify API permissions.",
                    "detected_at": datetime.datetime.utcnow().isoformat()
                })

        # POL-004: Task overload
        active_tasks = db.query(Task).filter(
            Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"])
        ).count()
        if active_tasks > 96:  # 120% of 80-task baseline
            violations.append({
                "policy_id": "POL-004",
                "policy_name": "Task Backlog Governance",
                "severity": "Medium",
                "description": f"Active task count ({active_tasks}) exceeds 120% capacity threshold (96 tasks).",
                "entity": "Engineering Capacity",
                "recommended_action": "Pause new task intake. Prioritize backlog grooming with team leads.",
                "detected_at": datetime.datetime.utcnow().isoformat()
            })

        # POL-005: Unmitigated critical risks
        critical_risks = db.query(OrganizationalRisk).filter(
            OrganizationalRisk.level == "Critical",
            OrganizationalRisk.status == "Active"
        ).all()
        for risk in critical_risks:
            age_hours = (datetime.datetime.utcnow() - risk.created_at).total_seconds() / 3600
            if age_hours > 24:
                violations.append({
                    "policy_id": "POL-005",
                    "policy_name": "Risk Response SLA",
                    "severity": "Critical",
                    "description": f"Critical risk '{risk.title}' unmitigated for {int(age_hours)}h (SLA: 24h).",
                    "entity": risk.title,
                    "recommended_action": risk.recommendation or "Escalate to executive team for immediate resolution.",
                    "detected_at": datetime.datetime.utcnow().isoformat()
                })

        # Persist violations
        for v in violations:
            db.add(PolicyViolation(
                policy_id=v["policy_id"],
                policy_name=v["policy_name"],
                severity=v["severity"],
                description=v["description"],
                entity_name=v["entity"],
                recommended_action=v["recommended_action"],
                status="Open",
                detected_at=datetime.datetime.utcnow()
            ))

        # Persist governance event
        db.add(GovernanceEvent(
            event_type="governance_scan",
            description=f"Full governance scan completed. {len(violations)} violation(s) detected.",
            severity="High" if any(v["severity"] == "Critical" for v in violations) else "Low",
            action_taken="Violations logged. Alerts generated.",
            created_at=datetime.datetime.utcnow()
        ))

        # Calculate governance score
        total_checks = len(POLICIES)
        critical_violations = len([v for v in violations if v["severity"] == "Critical"])
        high_violations = len([v for v in violations if v["severity"] == "High"])
        medium_violations = len([v for v in violations if v["severity"] == "Medium"])

        raw_score = 100 - (critical_violations * 20) - (high_violations * 10) - (medium_violations * 5)
        governance_score = max(0, min(100, raw_score))
        status = "Excellent" if governance_score >= 90 else "Good" if governance_score >= 75 else "At Risk" if governance_score >= 50 else "Critical"

        component_scores = {
            "policy_compliance": self._score_component([v for v in violations if v["policy_id"] == "POL-001"], 5),
            "security_posture": self._score_component([v for v in violations if v["policy_id"] == "POL-002"], 7),
            "operational_health": self._score_component([v for v in violations if v["policy_id"] == "POL-003"], 5),
            "audit_readiness": max(0, 100 - len(violations) * 8),
            "risk_response": self._score_component([v for v in violations if v["policy_id"] == "POL-005"], 3),
            "process_adherence": self._score_component([v for v in violations if v["policy_id"] == "POL-004"], 4),
        }

        score_record = GovernanceScore(
            overall_score=governance_score,
            status=status,
            component_scores=component_scores,
            total_violations=len(violations),
            critical_violations=critical_violations,
            calculated_at=datetime.datetime.utcnow()
        )
        db.add(score_record)
        db.commit()

        return {
            "governance_score": governance_score,
            "status": status,
            "component_scores": component_scores,
            "violations": violations,
            "total_violations": len(violations),
            "critical_violations": critical_violations,
            "high_violations": high_violations,
            "medium_violations": medium_violations,
            "policies_checked": POLICIES,
            "scanned_at": datetime.datetime.utcnow().isoformat()
        }

    def get_violations(self, db: Session) -> List[Dict[str, Any]]:
        records = db.query(PolicyViolation).order_by(PolicyViolation.detected_at.desc()).limit(50).all()
        return [
            {
                "id": r.id,
                "policy_id": r.policy_id,
                "policy_name": r.policy_name,
                "severity": r.severity,
                "description": r.description,
                "entity": r.entity_name,
                "recommended_action": r.recommended_action,
                "status": r.status,
                "detected_at": r.detected_at.isoformat()
            }
            for r in records
        ]

    def resolve_violation(self, db: Session, violation_id: int, resolution: str) -> Dict[str, Any]:
        v = db.query(PolicyViolation).filter(PolicyViolation.id == violation_id).first()
        if not v:
            return {"error": "Violation not found"}
        v.status = "Resolved"
        v.resolution_notes = resolution
        v.resolved_at = datetime.datetime.utcnow()
        db.commit()
        return {"status": "resolved", "violation_id": violation_id}
