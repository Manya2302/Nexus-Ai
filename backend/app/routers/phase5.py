"""
Phase 5 Governance, Market Intelligence, Board Advisor, and Optimization Router
"""
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Dict, Any, Optional

from ..database import get_db
from ..models import User, PolicyViolation, ApprovalRequest, BoardReport, ExecutiveRecommendation
from ..routers.auth import get_current_user

from ..agents.governance_agent import GovernanceAgent
from ..agents.market_agent import MarketAgent
from ..agents.board_advisor import BoardAdvisorAgent
from ..agents.optimization_agent import OptimizationAgent
from ..agents.enterprise_simulation import EnterpriseSimulationAgent

router = APIRouter(prefix="/phase5", tags=["Phase 5 — Governance, Market Intelligence & Board Advisory"])

governance_agent = GovernanceAgent()
market_agent = MarketAgent()
board_advisor = BoardAdvisorAgent()
optimization_agent = OptimizationAgent()
enterprise_sim = EnterpriseSimulationAgent()


# ─── GOVERNANCE ───────────────────────────────────────────────────────────────

@router.post("/governance/scan", response_model=Dict[str, Any])
def run_governance_scan(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Full autonomous governance scan — detects policy violations and scores compliance."""
    return governance_agent.scan_governance(db)

@router.get("/governance/violations", response_model=List[Dict[str, Any]])
def get_violations(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Returns all tracked policy violations."""
    return governance_agent.get_violations(db)

@router.post("/governance/violations/{violation_id}/resolve")
def resolve_violation(
    violation_id: int,
    payload: Dict[str, str],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Marks a policy violation as resolved with resolution notes."""
    resolution = payload.get("resolution", "Resolved by administrator.")
    return governance_agent.resolve_violation(db, violation_id, resolution)

@router.get("/governance/score", response_model=Dict[str, Any])
def get_governance_score(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Returns the latest governance score, or triggers a fresh scan."""
    from ..models import GovernanceScore
    latest = db.query(GovernanceScore).order_by(GovernanceScore.calculated_at.desc()).first()
    if latest:
        return {
            "overall_score": latest.overall_score,
            "status": latest.status,
            "component_scores": latest.component_scores or {},
            "total_violations": latest.total_violations,
            "critical_violations": latest.critical_violations,
            "calculated_at": latest.calculated_at.isoformat()
        }
    # Auto-scan if no score exists
    result = governance_agent.scan_governance(db)
    return {
        "overall_score": result["governance_score"],
        "status": result["status"],
        "component_scores": result["component_scores"],
        "total_violations": result["total_violations"],
        "critical_violations": result["critical_violations"],
        "calculated_at": result["scanned_at"]
    }


# ─── MARKET INTELLIGENCE ──────────────────────────────────────────────────────

@router.get("/market/signals", response_model=Dict[str, Any])
def get_market_signals(
    refresh: bool = False,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Returns external market signals, competitor threats, and opportunities."""
    return market_agent.get_market_signals(db, refresh=refresh)

@router.post("/market/analyze", response_model=Dict[str, Any])
def analyze_market_threat(
    payload: Dict[str, str],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Analyzes a specific competitor or market threat query."""
    query = payload.get("query", "")
    if not query.strip():
        raise HTTPException(status_code=400, detail="Query cannot be empty")
    return market_agent.analyze_competitor_threat(db, query)


# ─── EXECUTIVE BOARD ADVISOR ──────────────────────────────────────────────────

@router.post("/board/recommend", response_model=Dict[str, Any])
def get_board_recommendation(
    payload: Dict[str, str],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Executive AI Board Advisor — generates board-level strategic recommendation."""
    question = payload.get("question", "")
    if not question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    return board_advisor.generate_board_recommendation(question, db)

@router.post("/board/report", response_model=Dict[str, Any])
def generate_board_report(
    payload: Dict[str, str],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Generates a comprehensive quarterly board report."""
    period = payload.get("period", "quarterly")
    return board_advisor.generate_board_report(db, period=period)

@router.get("/board/report/latest", response_model=Dict[str, Any])
def get_latest_board_report(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Returns the most recent board report, or generates one if none exists."""
    report = db.query(BoardReport).order_by(BoardReport.generated_at.desc()).first()
    if not report:
        return board_advisor.generate_board_report(db)
    return {
        "id": report.id,
        "period": report.period,
        "health_score": report.health_score,
        "executive_summary": report.executive_summary,
        "key_risks": report.key_risks or [],
        "project_status": report.project_status or [],
        "investment_priorities": report.investment_priorities or [],
        "strategic_decisions": report.strategic_decisions or [],
        "growth_opportunities": report.growth_opportunities or [],
        "risk_summary": report.risk_summary or {},
        "financial_indicators": report.financial_indicators or {},
        "generated_at": report.generated_at.isoformat()
    }

@router.get("/board/investment-priorities", response_model=List[Dict[str, Any]])
def get_investment_priorities(current_user: User = Depends(get_current_user)):
    """Phase 5: Returns current AI-ranked investment priorities."""
    return board_advisor.get_investment_priorities()

@router.get("/board/history", response_model=List[Dict[str, Any]])
def get_board_recommendation_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Returns all past board-level recommendations."""
    recs = db.query(ExecutiveRecommendation).order_by(ExecutiveRecommendation.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "question": r.question,
            "headline": r.headline,
            "confidence": r.confidence,
            "risk_exposure": r.risk_exposure,
            "board_action": r.board_action,
            "status": r.status,
            "created_at": r.created_at.isoformat()
        }
        for r in recs
    ]


# ─── AUTONOMOUS OPTIMIZATION ──────────────────────────────────────────────────

@router.post("/optimization/scan", response_model=Dict[str, Any])
def run_optimization_scan(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Autonomous Optimization Agent — detects bottlenecks and generates efficiency recommendations."""
    return optimization_agent.run_optimization_scan(db)

@router.get("/optimization/history", response_model=List[Dict[str, Any]])
def get_optimization_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Returns past optimization actions and outcomes."""
    return optimization_agent.get_optimization_history(db)


# ─── ENTERPRISE SIMULATION (PHASE 5 ENHANCED) ────────────────────────────────

@router.post("/simulate/strategic", response_model=Dict[str, Any])
def run_strategic_simulation(
    payload: Dict[str, str],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Enterprise Simulation Agent — simulates strategic scenarios (acquisitions, hires, expansions)."""
    scenario = payload.get("scenario", "")
    if not scenario.strip():
        raise HTTPException(status_code=400, detail="Scenario cannot be empty")
    return enterprise_sim.simulate_strategic_scenario(scenario, db)

@router.get("/simulate/history", response_model=List[Dict[str, Any]])
def get_simulation_history(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Returns past strategic simulation runs."""
    return enterprise_sim.get_simulation_history(db)


# ─── APPROVAL WORKFLOW ────────────────────────────────────────────────────────

@router.post("/approvals/request", response_model=Dict[str, Any])
def create_approval_request(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Creates an autonomous action approval request."""
    req = ApprovalRequest(
        action_description=payload.get("action", ""),
        action_type=payload.get("type", "operational"),
        approval_level=payload.get("approval_level", "Manager"),
        requested_by=current_user.email
    )
    db.add(req)
    db.commit()
    db.refresh(req)
    return {"id": req.id, "status": "Pending", "approval_level": req.approval_level}

@router.get("/approvals", response_model=List[Dict[str, Any]])
def get_approval_requests(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Returns all pending approval requests."""
    reqs = db.query(ApprovalRequest).order_by(ApprovalRequest.created_at.desc()).all()
    return [
        {
            "id": r.id,
            "action": r.action_description,
            "type": r.action_type,
            "approval_level": r.approval_level,
            "status": r.status,
            "created_at": r.created_at.isoformat()
        }
        for r in reqs
    ]

@router.post("/approvals/{request_id}/resolve")
def resolve_approval(
    request_id: int,
    payload: Dict[str, str],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 5: Approves or rejects an autonomous action request."""
    req = db.query(ApprovalRequest).filter(ApprovalRequest.id == request_id).first()
    if not req:
        raise HTTPException(status_code=404, detail="Request not found")
    req.status = payload.get("decision", "Approved")
    req.approver = current_user.email
    req.notes = payload.get("notes", "")
    req.resolved_at = __import__("datetime").datetime.utcnow()
    db.commit()
    return {"status": req.status, "approver": req.approver}
