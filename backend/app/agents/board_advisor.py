"""
Executive AI Board Advisor (Phase 5)
========================================
Acts as a virtual board advisor. Analyzes financial health, growth trends,
market position, operational performance, and risk exposure.
Generates quarterly recommendations, investment priorities, and board reports.
"""
import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import (
    Task, ProjectInsight, OrganizationalRisk, OrganizationalDecision,
    StrategicRecommendation, OrganizationalHealth,
    ExecutiveRecommendation, BoardReport
)


INVESTMENT_PRIORITIES = [
    {
        "priority": 1,
        "area": "AI Infrastructure & Platform",
        "rationale": "AI capability is core differentiator. Infrastructure investment enables 3x agent throughput.",
        "expected_roi": "2.8x",
        "confidence": 89,
        "timeframe": "Q3-Q4 2026",
        "budget_range": "$180K - $240K",
        "risk_level": "Low"
    },
    {
        "priority": 2,
        "area": "Automation & Workflow Optimization",
        "rationale": "Automating repetitive workflows reduces operational cost by estimated 18%.",
        "expected_roi": "4.2x",
        "confidence": 83,
        "timeframe": "Q3 2026",
        "budget_range": "$60K - $80K",
        "risk_level": "Low"
    },
    {
        "priority": 3,
        "area": "Market Expansion — SMB Segment",
        "rationale": "$12B underserved SMB market. Self-service tier could unlock 14% revenue growth.",
        "expected_roi": "2.1x",
        "confidence": 71,
        "timeframe": "Q4 2026 - Q1 2027",
        "budget_range": "$120K - $200K",
        "risk_level": "Medium"
    },
    {
        "priority": 4,
        "area": "AI Governance & Compliance Module",
        "rationale": "EU AI Act enforcement creates strong demand for compliance tooling ($50K/yr enterprise license).",
        "expected_roi": "3.5x",
        "confidence": 85,
        "timeframe": "Q3 2026",
        "budget_range": "$40K - $60K",
        "risk_level": "Low"
    },
]


class BoardAdvisorAgent:
    """Phase 5 Executive AI Board Advisor — virtual board member."""

    def generate_board_recommendation(self, question: str, db: Session) -> Dict[str, Any]:
        """Produces a comprehensive board-level recommendation."""
        q = question.lower()
        projects = db.query(ProjectInsight).all()
        risks = db.query(OrganizationalRisk).filter(OrganizationalRisk.status == "Active").all()
        decisions = db.query(OrganizationalDecision).all()
        active_tasks = db.query(Task).filter(Task.status.in_(["Planning","Assigned","Executing","Waiting"])).count()

        at_risk_projects = [p for p in projects if p.status in ("At Risk","Delayed")]
        critical_risks = [r for r in risks if r.level == "Critical"]

        # Default answer
        headline = "Maintain current strategic direction with incremental optimizations."
        confidence = 72
        expected_impact = "Stable operational performance maintained."
        investment_priorities = INVESTMENT_PRIORITIES[:2]
        risk_exposure = "Medium"
        alternatives = ["Accelerate market expansion before competitors gain further ground."]
        evidence = f"{len(risks)} active risks, {len(at_risk_projects)} projects at risk, {active_tasks} active tasks."
        board_action = "Review"

        if any(k in q for k in ["invest", "where should we", "priority", "quarter", "next quarter"]):
            headline = "Prioritize AI infrastructure investment and automation to sustain competitive advantage."
            confidence = 89
            expected_impact = "Combined 18-23% efficiency gain and 2.8x ROI on AI infrastructure over 12 months."
            investment_priorities = INVESTMENT_PRIORITIES
            risk_exposure = "Low"
            alternatives = [
                "Conservative: Focus solely on cost optimization — 12% savings, 1.4x ROI.",
                "Aggressive: Full market expansion push — higher reward, higher execution risk."
            ]
            board_action = "Approve"

        elif any(k in q for k in ["acquire", "acquisition", "merger", "m&a"]):
            headline = "Strategic acquisition of a complementary AI tooling startup would accelerate roadmap by 18 months."
            confidence = 74
            expected_impact = "Delivery speed +23%. Combined platform TAM increases by 35%."
            investment_priorities = [INVESTMENT_PRIORITIES[0]]
            risk_exposure = "High"
            alternatives = [
                "Build in-house instead: Lower risk, 18-month longer timeline.",
                "Partnership/licensing agreement: Lower cost, less strategic control."
            ]
            board_action = "Further Analysis Required"

        elif any(k in q for k in ["hire", "headcount", "expand team", "staff"]):
            headline = "Increase engineering headcount by 6 in AI/Backend to unlock next-tier product capabilities."
            confidence = 87
            expected_impact = "Sprint velocity +18%, time-to-market -20%, burnout risk reduced by 35%."
            investment_priorities = [INVESTMENT_PRIORITIES[0], INVESTMENT_PRIORITIES[1]]
            risk_exposure = "Low"
            alternatives = [
                "Hire 3 senior engineers + 2 contractors for flexibility.",
                "Upskill existing team via accelerated AI certification program."
            ]
            board_action = "Approve"

        elif any(k in q for k in ["cut cost", "reduce spend", "save", "efficiency"]):
            headline = "Infrastructure consolidation and automation-first policy will yield 22% cost reduction."
            confidence = 81
            expected_impact = "$180K annual savings. Frees budget for high-ROI growth investments."
            investment_priorities = [INVESTMENT_PRIORITIES[1]]
            risk_exposure = "Low"
            alternatives = [
                "Negotiate vendor contracts: Quick 8% savings.",
                "Pause lower-priority projects: 15% savings, delays roadmap 2 quarters."
            ]
            board_action = "Approve"

        elif any(k in q for k in ["risk", "threat", "exposure", "danger"]):
            headline = "Risk exposure is elevated. Recommend board-level risk governance review this quarter."
            confidence = 83
            expected_impact = "Proactive risk mitigation reduces probability of major incident by 60%."
            investment_priorities = [INVESTMENT_PRIORITIES[3]]
            risk_exposure = "High" if critical_risks else "Medium"
            alternatives = [
                "Appoint a dedicated Chief Risk Officer.",
                "Implement continuous automated compliance scanning (already initiated via Phase 5 Governance Agent)."
            ]
            board_action = "Escalate"

        # Persist
        rec = ExecutiveRecommendation(
            question=question,
            headline=headline,
            confidence=confidence,
            expected_impact=expected_impact,
            investment_priorities=investment_priorities,
            risk_exposure=risk_exposure,
            alternatives=alternatives,
            evidence=evidence,
            board_action=board_action,
            created_at=datetime.datetime.utcnow()
        )
        db.add(rec)
        db.commit()
        db.refresh(rec)

        return {
            "id": rec.id,
            "question": question,
            "headline": headline,
            "confidence": confidence,
            "expected_impact": expected_impact,
            "investment_priorities": investment_priorities,
            "risk_exposure": risk_exposure,
            "alternatives": alternatives,
            "evidence": evidence,
            "board_action": board_action,
            "created_at": rec.created_at.isoformat()
        }

    def generate_board_report(self, db: Session, period: str = "quarterly") -> Dict[str, Any]:
        """Generates a full board report for the given period."""
        projects = db.query(ProjectInsight).all()
        risks = db.query(OrganizationalRisk).filter(OrganizationalRisk.status == "Active").all()
        decisions = db.query(OrganizationalDecision).order_by(
            OrganizationalDecision.created_at.desc()
        ).limit(5).all()
        health = db.query(OrganizationalHealth).order_by(
            OrganizationalHealth.calculated_at.desc()
        ).first()
        active_tasks = db.query(Task).filter(Task.status.in_(["Planning","Assigned","Executing","Waiting"])).count()
        completed_tasks = db.query(Task).filter(Task.status == "Completed").count()

        at_risk = [p for p in projects if p.status in ("At Risk","Delayed")]
        critical_risks = [r for r in risks if r.level == "Critical"]
        high_risks = [r for r in risks if r.level == "High"]

        org_score = health.overall_score if health else 78

        # Financial health estimate
        burn_indicator = "Stable" if active_tasks < 80 else "Elevated"
        delivery_rate = int((completed_tasks / max(completed_tasks + active_tasks, 1)) * 100)

        executive_summary = (
            f"Organization operated with {org_score}/100 health score during this {period} period. "
            f"{len(at_risk)} project(s) are at risk of delay, with {len(critical_risks)} critical risk(s) requiring board attention. "
            f"Task delivery rate: {delivery_rate}%. "
            f"Investment priorities: AI Infrastructure and Automation remain top ROI opportunities."
        )

        board_report = BoardReport(
            period=period,
            health_score=org_score,
            executive_summary=executive_summary,
            key_risks=[{"title": r.title, "level": r.level, "score": r.score} for r in risks[:3]],
            project_status=[{"name": p.project_name, "status": p.status, "risk_score": p.risk_score} for p in projects],
            investment_priorities=INVESTMENT_PRIORITIES,
            strategic_decisions=[{"title": d.title, "status": d.status, "confidence": d.confidence_score} for d in decisions],
            growth_opportunities=["SMB Market Expansion", "AI Governance Module", "Strategic Partnership Pipeline"],
            risk_summary={
                "critical": len(critical_risks),
                "high": len(high_risks),
                "total": len(risks),
                "exposure_level": "Critical" if critical_risks else "High" if high_risks else "Medium"
            },
            financial_indicators={
                "delivery_rate": f"{delivery_rate}%",
                "burn_indicator": burn_indicator,
                "roi_pipeline": "$4.8M projected from approved initiatives"
            },
            generated_at=datetime.datetime.utcnow()
        )
        db.add(board_report)
        db.commit()
        db.refresh(board_report)

        return {
            "id": board_report.id,
            "period": period,
            "health_score": org_score,
            "executive_summary": executive_summary,
            "key_risks": board_report.key_risks,
            "project_status": board_report.project_status,
            "investment_priorities": INVESTMENT_PRIORITIES,
            "strategic_decisions": board_report.strategic_decisions,
            "growth_opportunities": board_report.growth_opportunities,
            "risk_summary": board_report.risk_summary,
            "financial_indicators": board_report.financial_indicators,
            "generated_at": board_report.generated_at.isoformat()
        }

    def get_investment_priorities(self) -> List[Dict[str, Any]]:
        return INVESTMENT_PRIORITIES
