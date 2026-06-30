from pydantic import BaseModel, EmailStr
from typing import List, Optional, Dict, Any
from datetime import datetime

# Token Schemas
class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    email: Optional[str] = None

# User Schemas
class UserBase(BaseModel):
    name: str
    email: EmailStr
    role: Optional[str] = "user"
    preferences: Optional[Dict[str, Any]] = {}

class UserCreate(UserBase):
    password: str

class UserUpdatePreferences(BaseModel):
    preferences: Dict[str, Any]

class UserResponse(UserBase):
    id: int
    class Config:
        from_attributes = True

# Conversation Schemas
class ConversationBase(BaseModel):
    sender: str
    text: str
    audio_path: Optional[str] = None

class ConversationCreate(ConversationBase):
    pass

class ConversationResponse(ConversationBase):
    id: int
    user_id: int
    timestamp: datetime
    class Config:
        from_attributes = True

# Plan Step Schema
class PlanStep(BaseModel):
    id: int
    description: str
    status: str # "pending", "in_progress", "completed", "failed"
    agent: str

# Plan Schemas
class PlanBase(BaseModel):
    title: str
    steps: List[PlanStep]

class PlanCreate(PlanBase):
    task_id: int

class PlanResponse(PlanBase):
    id: int
    task_id: int
    created_at: datetime
    class Config:
        from_attributes = True

# Task Schemas
class TaskBase(BaseModel):
    title: str
    description: Optional[str] = None
    status: Optional[str] = "Planning"
    priority: Optional[str] = "medium"
    assigned_agent: Optional[str] = None
    confidence_score: Optional[int] = 100
    routing_reason: Optional[str] = None
    progress_percentage: Optional[int] = 0

class TaskCreate(TaskBase):
    pass

class TaskUpdate(BaseModel):
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[str] = None
    priority: Optional[str] = None
    assigned_agent: Optional[str] = None
    confidence_score: Optional[int] = None
    routing_reason: Optional[str] = None
    progress_percentage: Optional[int] = None

class TaskResponse(TaskBase):
    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
    completed_at: Optional[datetime] = None
    plans: List[PlanResponse] = []
    class Config:
        from_attributes = True

# Agent Registry Schemas
class AgentBase(BaseModel):
    name: str
    description: Optional[str] = None
    capabilities: List[str] = []
    status: Optional[str] = "active"
    version: Optional[str] = "1.0.0"
    health_state: Optional[str] = "healthy"
    input_requirements: Optional[str] = None
    output_format: Optional[str] = None

class AgentCreate(AgentBase):
    pass

class AgentResponse(AgentBase):
    id: int
    class Config:
        from_attributes = True

class AgentStatusUpdate(BaseModel):
    status: str

# Voice & Intent Request
class VoiceCommandRequest(BaseModel):
    text: Optional[str] = None
    # If audio is uploaded, it will be via multipart/form-data rather than JSON.

class CommandExecutionResponse(BaseModel):
    text: str
    intent: Dict[str, Any]
    execution_plan: Optional[PlanResponse] = None
    task: Optional[TaskResponse] = None

# Execution Log Schema
class ExecutionLogResponse(BaseModel):
    id: int
    task_id: Optional[int] = None
    event_type: str
    message: str
    timestamp: datetime
    class Config:
        from_attributes = True

# ─────────────────────────────────────────────
#  PHASE 3: Organizational Memory & Decision Intelligence Schemas
# ─────────────────────────────────────────────

class OrganizationalMemoryBase(BaseModel):
    category: str
    source: str
    title: str
    content: str
    metadata_json: Optional[Dict[str, Any]] = {}

class OrganizationalMemoryCreate(OrganizationalMemoryBase):
    pass

class OrganizationalMemoryResponse(OrganizationalMemoryBase):
    id: int
    created_at: datetime
    class Config:
        from_attributes = True

class OrganizationalDecisionBase(BaseModel):
    title: str
    description: Optional[str] = None
    category: str
    status: Optional[str] = "Proposed"
    approved_by: Optional[str] = None
    impact: Optional[str] = None
    alternatives: Optional[List[str]] = []
    confidence_score: Optional[int] = 100
    outcome: Optional[str] = None
    success_metrics: Optional[Dict[str, Any]] = {}

class OrganizationalDecisionCreate(OrganizationalDecisionBase):
    pass

class OrganizationalDecisionResponse(OrganizationalDecisionBase):
    id: int
    created_at: datetime
    updated_at: datetime
    class Config:
        from_attributes = True

class OrganizationalRiskBase(BaseModel):
    title: str
    description: Optional[str] = None
    category: str
    score: Optional[int] = 50
    level: Optional[str] = "Medium"
    status: Optional[str] = "Active"
    affected_team: Optional[str] = None
    recommendation: Optional[str] = None
    prediction: Optional[str] = None
    future_risk_probability: Optional[int] = 0

class OrganizationalRiskResponse(OrganizationalRiskBase):
    id: int
    created_at: datetime
    updated_at: datetime
    class Config:
        from_attributes = True

class MeetingInsightResponse(BaseModel):
    id: int
    meeting_title: str
    platform: str
    transcript: Optional[str] = None
    summary: Optional[str] = None
    decisions: List[str] = []
    action_items: List[Dict[str, Any]] = []
    meeting_date: datetime
    class Config:
        from_attributes = True

class ProjectInsightResponse(BaseModel):
    id: int
    project_name: str
    status: str
    velocity: float
    delayed_milestones: List[Dict[str, Any]] = []
    resource_utilization: Dict[str, Any] = {}
    risk_score: int
    updated_at: datetime
    class Config:
        from_attributes = True

class KnowledgeGraphNodeResponse(BaseModel):
    id: int
    node_type: str
    name: str
    properties: Dict[str, Any] = {}
    class Config:
        from_attributes = True

class KnowledgeGraphEdgeResponse(BaseModel):
    id: int
    source_node_id: int
    target_node_id: int
    relation_type: str
    properties: Dict[str, Any] = {}
    class Config:
        from_attributes = True

class KnowledgeGraphData(BaseModel):
    nodes: List[KnowledgeGraphNodeResponse]
    edges: List[KnowledgeGraphEdgeResponse]

class DecisionHistoryResponse(BaseModel):
    id: int
    decision_id: int
    action: str
    actor: str
    notes: Optional[str] = None
    timestamp: datetime
    class Config:
        from_attributes = True

class RecommendationFeedbackCreate(BaseModel):
    recommendation_text: str
    context_query: str
    confidence_score: float
    feedback: str  # "accepted" or "rejected"

class AskDecisionRequest(BaseModel):
    question: str

class AskDecisionResponse(BaseModel):
    recommendation: str
    confidence: int
    evidence: str
    alternative_options: List[str]
    risk_level: str
    expected_impact: str

class FeedbackSubmitRequest(BaseModel):
    recommendation_text: str
    context_query: str
    confidence_score: float
    feedback: str  # "accepted" or "rejected"


# ─────────────────────────────────────────────
#  PHASE 4: Organizational Digital Twin & Predictive Simulation
# ─────────────────────────────────────────────

class SimulationRequest(BaseModel):
    scenario: str

class SimulationResponse(BaseModel):
    scenario: str
    project_delay_days: int
    risk_level: str
    affected_teams: int
    affected_projects: List[str]
    impact_description: str
    recommended_mitigation: str


# ─────────────────────────────────────────────
#  PHASE 4: Autonomous Enterprise Intelligence Schemas
# ─────────────────────────────────────────────

class StrategicRecommendationResponse(BaseModel):
    id: int
    question: str
    recommendation: str
    confidence: int
    expected_impact: Optional[str] = None
    cost_estimate: Optional[str] = None
    predicted_roi: Optional[str] = None
    risk_level: str
    category: str
    alternative_options: List[str] = []
    evidence: Optional[str] = None
    created_at: Optional[str] = None

class StrategicRecommendationRequest(BaseModel):
    question: str

class TeamUtilization(BaseModel):
    team: str
    headcount: int
    capacity: int
    active_tasks: int
    utilization: int
    status: str

class ResourceRecommendation(BaseModel):
    action: str
    reason: str
    impact: str
    cost: str
    priority: str

class ResourceAnalysisResponse(BaseModel):
    id: int
    summary: str
    team_utilization: List[Dict[str, Any]]
    recommendations: List[Dict[str, Any]]
    expected_productivity_gain: int
    total_active_tasks: int
    total_projects: int
    at_risk_projects: int
    overall_utilization_pct: int

class ProjectForecast(BaseModel):
    project_name: str
    current_status: str
    velocity: float
    delay_probability: int
    expected_delay_days: int
    estimated_completion: str
    root_causes: List[str]
    mitigation: str
    risk_score: int

class ForecastResponse(BaseModel):
    id: int
    project_forecasts: List[Dict[str, Any]]
    overall_delay_probability: int
    resource_shortage_risk: str
    next_month_prediction: str
    total_projects_tracked: int
    high_risk_projects: int
    generated_at: str

class WorkforceEmployeeData(BaseModel):
    team: str
    employee: str
    task_load: int
    meeting_hours_week: float
    burnout_risk: str
    utilization_pct: int
    productivity_score: int
    recommendation: str

class WorkforceHealthResponse(BaseModel):
    org_health_status: str
    workforce_data: List[Dict[str, Any]]
    critical_alerts: List[Dict[str, Any]]
    total_employees_monitored: int
    teams_at_risk: int
    summary: str

class HealthScoreResponse(BaseModel):
    id: int
    overall_score: int
    status: str
    components: Dict[str, int]
    calculated_at: str

class ExecutiveBriefingResponse(BaseModel):
    id: int
    health_score: int
    health_status: str
    health_components: Dict[str, int]
    key_risks: List[Dict[str, Any]]
    critical_decisions: List[Dict[str, Any]]
    resource_issues: List[str]
    project_delays: List[Dict[str, Any]]
    growth_opportunities: List[str]
    upcoming_deadlines: List[Dict[str, Any]]
    executive_summary: str
    generated_at: str
