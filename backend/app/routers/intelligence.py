from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List, Optional, Dict, Any

from ..database import get_db
from ..models import (
    User, OrganizationalMemory, OrganizationalDecision, OrganizationalRisk,
    DecisionHistory, MeetingInsight, ProjectInsight, StrategicRecommendation
)
from ..schemas import (
    OrganizationalMemoryResponse, OrganizationalMemoryCreate,
    OrganizationalDecisionResponse, OrganizationalDecisionCreate,
    OrganizationalRiskResponse, MeetingInsightResponse, ProjectInsightResponse,
    KnowledgeGraphData, DecisionHistoryResponse, AskDecisionRequest,
    AskDecisionResponse, FeedbackSubmitRequest, SimulationRequest, SimulationResponse,
    StrategicRecommendationRequest, StrategicRecommendationResponse,
    ResourceAnalysisResponse, ForecastResponse, WorkforceHealthResponse,
    HealthScoreResponse, ExecutiveBriefingResponse
)
from ..routers.auth import get_current_user

# Phase 3 Agents
from ..agents.memory_agent import MemoryAgent
from ..agents.decision_agent import DecisionAgent
from ..agents.risk_agent import RiskAgent
from ..agents.analytics_agent import AnalyticsAgent
from ..agents.graph_agent import GraphAgent
from ..agents.simulation_agent import SimulationAgent

# Phase 4 Agents
from ..agents.strategic_agent import StrategicAgent
from ..agents.resource_agent import ResourceAgent
from ..agents.forecasting_agent import ForecastingAgent
from ..agents.workforce_agent import WorkforceAgent
from ..agents.health_engine import HealthEngine

router = APIRouter(prefix="/intelligence", tags=["Intelligence & Strategic Operations Layer"])

# Instantiate all agents
memory_agent = MemoryAgent()
decision_agent = DecisionAgent()
risk_agent = RiskAgent()
analytics_agent = AnalyticsAgent()
graph_agent = GraphAgent()
simulation_agent = SimulationAgent()
strategic_agent = StrategicAgent()
resource_agent = ResourceAgent()
forecasting_agent = ForecastingAgent()
workforce_agent = WorkforceAgent()
health_engine = HealthEngine()


# ─── MEMORY LAYER ────────────────────────────────────────────────────────────

@router.get("/memory", response_model=List[OrganizationalMemoryResponse])
async def get_or_search_memory(
    query: Optional[str] = None,
    category: Optional[str] = None,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if query:
        results = await memory_agent.search_memory(db, query)
        memories = []
        for r in results:
            if category and r["category"].lower() != category.lower():
                continue
            memories.append(r)
        return memories
    q = db.query(OrganizationalMemory)
    if category:
        q = q.filter(OrganizationalMemory.category == category)
    return q.order_by(OrganizationalMemory.created_at.desc()).all()

@router.post("/memory", response_model=OrganizationalMemoryResponse)
async def create_memory_item(
    payload: OrganizationalMemoryCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return await memory_agent.store_memory(
        db=db, title=payload.title, content=payload.content,
        category=payload.category, source=payload.source,
        metadata_json=payload.metadata_json
    )

@router.get("/memory/explain", response_model=Dict[str, Any])
async def explain_project_delay(
    project_name: str,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return await memory_agent.explain_delay(db, project_name)


# ─── DECISION INTELLIGENCE ────────────────────────────────────────────────────

@router.get("/decisions", response_model=List[OrganizationalDecisionResponse])
def get_decisions(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(OrganizationalDecision).order_by(OrganizationalDecision.created_at.desc()).all()

@router.post("/decisions/ask", response_model=AskDecisionResponse)
async def ask_decision_recommendation(
    payload: AskDecisionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not payload.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    return await decision_agent.generate_recommendation(payload.question, db)

@router.post("/decisions/feedback")
def submit_recommendation_feedback(
    payload: FeedbackSubmitRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    return decision_agent.submit_feedback(
        db=db, rec_text=payload.recommendation_text,
        context=payload.context_query,
        score=payload.confidence_score, feedback=payload.feedback
    )

@router.get("/decisions/history", response_model=List[DecisionHistoryResponse])
def get_decision_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(DecisionHistory).order_by(DecisionHistory.timestamp.desc()).all()


# ─── RISK INTELLIGENCE ────────────────────────────────────────────────────────

@router.get("/risks", response_model=List[OrganizationalRiskResponse])
def get_risks(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(OrganizationalRisk).order_by(OrganizationalRisk.score.desc()).all()

@router.post("/risks/scan", response_model=List[OrganizationalRiskResponse])
async def trigger_risk_scan(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return await risk_agent.scan_organizational_risks(db)


# ─── ANALYTICS ────────────────────────────────────────────────────────────────

@router.get("/analytics", response_model=Dict[str, Any])
def get_dashboard_analytics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return analytics_agent.get_organizational_metrics(db)


# ─── KNOWLEDGE GRAPH ──────────────────────────────────────────────────────────

@router.get("/graph", response_model=KnowledgeGraphData)
def get_knowledge_graph(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return graph_agent.get_graph_data(db)

@router.post("/graph/query", response_model=Dict[str, Any])
def query_knowledge_graph(
    payload: Dict[str, str],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    question = payload.get("question", "")
    if not question:
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    return graph_agent.query_graph_relationships(db, question)


# ─── DIGITAL TWIN SIMULATION ──────────────────────────────────────────────────

@router.post("/simulate", response_model=SimulationResponse)
def run_simulation(
    payload: SimulationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if not payload.scenario.strip():
        raise HTTPException(status_code=400, detail="Scenario cannot be empty")
    return simulation_agent.simulate_scenario(payload.scenario, db)


# ─── PHASE 4: STRATEGIC INTELLIGENCE ─────────────────────────────────────────

@router.post("/strategic/recommend", response_model=StrategicRecommendationResponse)
def get_strategic_recommendation(
    payload: StrategicRecommendationRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 4: Virtual executive advisor — generates full strategic recommendation with ROI, cost, and evidence."""
    if not payload.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty")
    return strategic_agent.generate_strategic_recommendation(payload.question, db)

@router.get("/strategic/history", response_model=List[StrategicRecommendationResponse])
def get_strategic_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Phase 4: Returns all past strategic recommendations."""
    return strategic_agent.get_all_recommendations(db)

@router.post("/strategic/feedback")
def submit_strategic_feedback(
    payload: Dict[str, Any],
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Phase 4: Accept or reject a strategic recommendation to update learning weights."""
    rec_id = payload.get("id")
    feedback = payload.get("feedback")
    outcome = payload.get("outcome", "")
    if not rec_id or not feedback:
        raise HTTPException(status_code=400, detail="id and feedback are required")
    rec = db.query(StrategicRecommendation).filter(StrategicRecommendation.id == rec_id).first()
    if not rec:
        raise HTTPException(status_code=404, detail="Recommendation not found")
    rec.status = "Approved" if feedback == "accepted" else "Rejected"
    rec.outcome = outcome or None
    db.commit()
    # Feed into global learning loop
    decision_agent.submit_feedback(db, rec.recommendation, rec.question, rec.confidence_score, feedback)
    return {"status": "success", "message": f"Strategic recommendation {feedback}. Learning loop updated."}


# ─── PHASE 4: RESOURCE OPTIMIZATION ──────────────────────────────────────────

@router.get("/resources/analyze", response_model=ResourceAnalysisResponse)
def analyze_resources(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Phase 4: Resource Optimization Agent — full workforce allocation analysis."""
    return resource_agent.analyze_resource_allocation(db)

@router.get("/resources/workforce", response_model=List[Dict[str, Any]])
def get_workforce_metrics(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Phase 4: Returns historical workforce metric snapshots."""
    return resource_agent.get_workforce_metrics(db)


# ─── PHASE 4: FORECASTING ─────────────────────────────────────────────────────

@router.get("/forecast", response_model=ForecastResponse)
def get_organizational_forecast(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Phase 4: Forecasting Agent — 30-day organizational delivery and risk prediction."""
    return forecasting_agent.forecast_project_outcomes(db)


# ─── PHASE 4: WORKFORCE INTELLIGENCE ─────────────────────────────────────────

@router.get("/workforce/health", response_model=WorkforceHealthResponse)
def get_workforce_health(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Phase 4: Workforce Intelligence Agent — burnout, utilization, and productivity scan."""
    return workforce_agent.scan_workforce_health(db)


# ─── PHASE 4: ENTERPRISE HEALTH ───────────────────────────────────────────────

@router.get("/health/score", response_model=HealthScoreResponse)
def get_health_score(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Phase 4: Enterprise Health Engine — calculates overall organizational health score (0-100)."""
    return health_engine.calculate_health_score(db)

@router.post("/health/briefing", response_model=ExecutiveBriefingResponse)
def generate_executive_briefing(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Phase 4: Generate a full daily executive briefing with risks, decisions, project status, and opportunities."""
    return health_engine.generate_executive_briefing(db)

@router.get("/health/briefing/latest", response_model=ExecutiveBriefingResponse)
def get_latest_briefing(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """Phase 4: Returns the most recently generated executive briefing."""
    from ..models import ExecutiveBriefing
    b = db.query(ExecutiveBriefing).order_by(ExecutiveBriefing.generated_at.desc()).first()
    if not b:
        return health_engine.generate_executive_briefing(db)
    health = health_engine.calculate_health_score(db)
    return {
        "id": b.id,
        "health_score": b.health_score,
        "health_status": b.health_status,
        "health_components": health["components"],
        "key_risks": b.key_risks or [],
        "critical_decisions": b.critical_decisions or [],
        "resource_issues": b.resource_issues or [],
        "project_delays": b.project_delays or [],
        "growth_opportunities": b.growth_opportunities or [],
        "upcoming_deadlines": b.upcoming_deadlines or [],
        "executive_summary": b.executive_summary or "",
        "generated_at": b.generated_at.isoformat()
    }
