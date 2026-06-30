import datetime
from sqlalchemy import Column, Integer, String, DateTime, ForeignKey, JSON, Boolean, Text, Float
from sqlalchemy.orm import relationship
from .database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    role = Column(String, default="user")
    preferences = Column(JSON, default=dict)
    
    conversations = relationship("Conversation", back_populates="user", cascade="all, delete-orphan")
    tasks = relationship("Task", back_populates="user", cascade="all, delete-orphan")
    user_preferences_rel = relationship("UserPreference", uselist=False, back_populates="user", cascade="all, delete-orphan")
    workflow_executions = relationship("WorkflowExecution", back_populates="user", cascade="all, delete-orphan")

class UserPreference(Base):
    __tablename__ = "user_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False, unique=True)
    preferred_meeting_time = Column(String, default="11:00 AM")
    weekly_focus = Column(String, default="Core Velocity")
    communication_style = Column(String, default="concise")
    custom_preferences = Column(JSON, default=dict)

    user = relationship("User", back_populates="user_preferences_rel")

class Conversation(Base):
    __tablename__ = "conversations"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    sender = Column(String, nullable=False)  # "user" or "agent"
    text = Column(Text, nullable=False)
    audio_path = Column(String, nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="conversations")

class Task(Base):
    __tablename__ = "tasks"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    status = Column(String, default="Planning")  # Planning, Assigned, Executing, Waiting, Completed, Failed
    priority = Column(String, default="medium")
    assigned_agent = Column(String, nullable=True)
    confidence_score = Column(Integer, default=100)
    routing_reason = Column(Text, nullable=True)
    progress_percentage = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)

    user = relationship("User", back_populates="tasks")
    plans = relationship("Plan", back_populates="task", cascade="all, delete-orphan")
    execution_logs = relationship("ExecutionLog", back_populates="task", cascade="all, delete-orphan")
    workflow_executions = relationship("WorkflowExecution", back_populates="task")

class Plan(Base):
    __tablename__ = "plans"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=False)
    title = Column(String, nullable=False)
    steps = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    task = relationship("Task", back_populates="plans")

class Agent(Base):
    __tablename__ = "agent_registry"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, index=True, nullable=False)
    description = Column(Text, nullable=True)
    capabilities = Column(JSON, default=list)
    status = Column(String, default="active")
    version = Column(String, default="1.0.0")
    health_state = Column(String, default="healthy")
    input_requirements = Column(Text, nullable=True)
    output_format = Column(Text, nullable=True)

class ExecutionLog(Base):
    __tablename__ = "execution_logs"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    event_type = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    task = relationship("Task", back_populates="execution_logs")

# ─────────────────────────────────────────────
#  PHASE 2: Enterprise Integration Platform
# ─────────────────────────────────────────────

class Integration(Base):
    """Central registry for all external service integrations."""
    __tablename__ = "integrations"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, nullable=False)                  # "Google Calendar", "Gmail", "Zoom"
    platform_type = Column(String, nullable=False, unique=True)  # "google_calendar", "gmail", "zoom"
    category = Column(String, nullable=False)              # "meeting", "email", "productivity", "communication"
    icon = Column(String, nullable=True)                   # emoji or icon identifier
    description = Column(Text, nullable=True)
    status = Column(String, default="disconnected")        # "connected", "disconnected", "error", "validating"
    health_status = Column(String, default="unknown")      # "healthy", "degraded", "offline", "unknown"
    last_validated_at = Column(DateTime, nullable=True)
    validation_error = Column(Text, nullable=True)
    is_enabled = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow)

    credentials = relationship("IntegrationCredential", back_populates="integration", cascade="all, delete-orphan")
    health_records = relationship("IntegrationHealth", back_populates="integration", cascade="all, delete-orphan")
    permissions = relationship("IntegrationPermission", back_populates="integration", cascade="all, delete-orphan")
    audit_logs = relationship("IntegrationAuditLog", back_populates="integration", cascade="all, delete-orphan")

class IntegrationCredential(Base):
    """AES-256 encrypted credentials per integration."""
    __tablename__ = "integration_credentials"

    id = Column(Integer, primary_key=True, index=True)
    integration_id = Column(Integer, ForeignKey("integrations.id"), nullable=False)
    credential_key = Column(String, nullable=False)        # "client_id", "client_secret", "access_token", "api_key"
    encrypted_value = Column(Text, nullable=False)         # Fernet/AES encrypted
    key_hint = Column(String, nullable=True)               # Last 4 chars for display: "***XYZ"
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow)

    integration = relationship("Integration", back_populates="credentials")

class IntegrationHealth(Base):
    """Health check history per integration."""
    __tablename__ = "integration_health"

    id = Column(Integer, primary_key=True, index=True)
    integration_id = Column(Integer, ForeignKey("integrations.id"), nullable=False)
    status = Column(String, nullable=False)               # "healthy", "degraded", "offline"
    response_time_ms = Column(Integer, nullable=True)
    http_status_code = Column(Integer, nullable=True)
    error_code = Column(String, nullable=True)
    error_message = Column(Text, nullable=True)
    permissions_granted = Column(JSON, default=list)       # Scopes/permissions confirmed
    checked_at = Column(DateTime, default=datetime.datetime.utcnow)

    integration = relationship("Integration", back_populates="health_records")

class IntegrationPermission(Base):
    """Agent ↔ Integration permission matrix."""
    __tablename__ = "integration_permissions"

    id = Column(Integer, primary_key=True, index=True)
    integration_id = Column(Integer, ForeignKey("integrations.id"), nullable=False)
    agent_name = Column(String, nullable=False)            # "Calendar Agent", "Email Agent"
    permission_type = Column(String, nullable=False)       # "read", "write", "create", "delete", "full"
    is_granted = Column(Boolean, default=False)
    granted_at = Column(DateTime, nullable=True)
    granted_by = Column(String, nullable=True)             # user email

    integration = relationship("Integration", back_populates="permissions")

class IntegrationAuditLog(Base):
    """Full audit trail of every integration action."""
    __tablename__ = "integration_audit_logs"

    id = Column(Integer, primary_key=True, index=True)
    integration_id = Column(Integer, ForeignKey("integrations.id"), nullable=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    agent_name = Column(String, nullable=False)
    action = Column(String, nullable=False)                # "create_event", "send_email", "create_meeting"
    platform = Column(String, nullable=False)              # "Google Calendar", "Gmail", "Zoom"
    status = Column(String, nullable=False)                # "success", "failed", "partial", "skipped"
    request_summary = Column(JSON, nullable=True)          # Sanitized request params
    response_summary = Column(JSON, nullable=True)         # Sanitized response
    error_message = Column(Text, nullable=True)
    execution_time_ms = Column(Integer, nullable=True)
    is_simulation = Column(Boolean, default=False)         # Was this a simulated action?
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

    integration = relationship("Integration", back_populates="audit_logs")

class WorkflowExecution(Base):
    """Multi-agent workflow execution tracking."""
    __tablename__ = "workflow_executions"

    id = Column(Integer, primary_key=True, index=True)
    task_id = Column(Integer, ForeignKey("tasks.id"), nullable=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    workflow_name = Column(String, nullable=False)
    trigger_command = Column(Text, nullable=True)
    status = Column(String, default="pending")             # "pending", "running", "completed", "failed", "partial"
    steps = Column(JSON, default=list)                     # [{agent, action, status, result, timestamp, duration_ms}]
    total_agents = Column(Integer, default=0)
    completed_agents = Column(Integer, default=0)
    failed_agents = Column(Integer, default=0)
    started_at = Column(DateTime, nullable=True)
    completed_at = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

    user = relationship("User", back_populates="workflow_executions")
    task = relationship("Task", back_populates="workflow_executions")

class AgentHealthMetric(Base):
    """Running health metrics per agent."""
    __tablename__ = "agent_health_metrics"

    id = Column(Integer, primary_key=True, index=True)
    agent_name = Column(String, unique=True, nullable=False)
    total_executions = Column(Integer, default=0)
    successful_executions = Column(Integer, default=0)
    failed_executions = Column(Integer, default=0)
    total_execution_time_ms = Column(Integer, default=0)
    avg_execution_time_ms = Column(Float, default=0.0)
    success_rate = Column(Float, default=100.0)
    last_execution_at = Column(DateTime, nullable=True)
    last_success_at = Column(DateTime, nullable=True)
    last_error = Column(Text, nullable=True)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow)

# ─────────────────────────────────────────────
#  PHASE 3: Organizational Memory & Decision Intelligence
# ─────────────────────────────────────────────

class OrganizationalMemory(Base):
    """Long-term organizational memory with metadata and embedding support."""
    __tablename__ = "organizational_memory"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, nullable=False)              # "decision", "meeting", "task", "project", "document", "workflow", "conversation"
    source = Column(String, nullable=False)                # "Google Meet", "Teams", "Zoom", "Gmail", "Outlook", "Calendar", "Tasks", "Workflow", "Audit Log", "User Conversation"
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    metadata_json = Column(JSON, default=dict)             # Extended metadata
    embedding_vector = Column(JSON, nullable=True)         # Vector representation (array of floats)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)

class OrganizationalDecision(Base):
    """Strategic, technical, or operational decisions tracked by the platform."""
    __tablename__ = "organizational_decisions"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    category = Column(String, nullable=False)              # "Strategic", "Project", "Technical", "Operational"
    status = Column(String, default="Proposed")            # "Proposed", "Approved", "Rejected", "Implemented"
    approved_by = Column(String, nullable=True)            # User name or email
    impact = Column(Text, nullable=True)
    alternatives = Column(JSON, default=list)              # List of alternative options
    confidence_score = Column(Integer, default=100)
    outcome = Column(Text, nullable=True)                  # Post-decision result
    success_metrics = Column(JSON, default=dict)           # E.g., {"productivity_increase": "15%"}
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class OrganizationalRisk(Base):
    """Predicted or observed organizational problems and resource conflicts."""
    __tablename__ = "organizational_risks"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    category = Column(String, nullable=False)              # "Project Delay", "Missed Deadline", "Budget Overrun", "Resource Conflict", "Meeting Bottleneck", "Communication Gap", "Task Overload", "Team Burnout"
    score = Column(Integer, default=50)                    # 0-100 scale
    level = Column(String, default="Medium")               # "Low", "Medium", "High", "Critical"
    status = Column(String, default="Active")              # "Active", "Mitigated", "Resolved"
    affected_team = Column(String, nullable=True)
    recommendation = Column(Text, nullable=True)
    prediction = Column(Text, nullable=True)
    future_risk_probability = Column(Integer, default=0)   # 0-100 percentage
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class MeetingInsight(Base):
    """Detailed insights, transcripts, decisions, and actions from meetings."""
    __tablename__ = "meeting_insights"

    id = Column(Integer, primary_key=True, index=True)
    meeting_title = Column(String, nullable=False)
    platform = Column(String, nullable=False)              # "Google Meet", "Teams", "Zoom"
    transcript = Column(Text, nullable=True)
    summary = Column(Text, nullable=True)
    decisions = Column(JSON, default=list)                 # List of decision texts
    action_items = Column(JSON, default=list)              # List of action item texts/owners
    meeting_date = Column(DateTime, default=datetime.datetime.utcnow)

class ProjectInsight(Base):
    """Aggregate health and delivery velocity for projects."""
    __tablename__ = "project_insights"

    id = Column(Integer, primary_key=True, index=True)
    project_name = Column(String, unique=True, nullable=False)
    status = Column(String, default="On Track")            # "On Track", "At Risk", "Delayed"
    velocity = Column(Float, default=1.0)                  # Milestone progress rate
    delayed_milestones = Column(JSON, default=list)        # List of delayed milestone details
    resource_utilization = Column(JSON, default=dict)       # Team capacity maps
    risk_score = Column(Integer, default=0)
    updated_at = Column(DateTime, default=datetime.datetime.utcnow, onupdate=datetime.datetime.utcnow)

class KnowledgeGraphNode(Base):
    """Knowledge Graph Entity node."""
    __tablename__ = "knowledge_graph_nodes"

    id = Column(Integer, primary_key=True, index=True)
    node_type = Column(String, nullable=False)             # "Employee", "Project", "Meeting", "Decision", "Task", "Outcome", "Department"
    name = Column(String, nullable=False)
    properties = Column(JSON, default=dict)

class KnowledgeGraphEdge(Base):
    """Knowledge Graph relationship edge."""
    __tablename__ = "knowledge_graph_edges"

    id = Column(Integer, primary_key=True, index=True)
    source_node_id = Column(Integer, ForeignKey("knowledge_graph_nodes.id", ondelete="CASCADE"), nullable=False)
    target_node_id = Column(Integer, ForeignKey("knowledge_graph_nodes.id", ondelete="CASCADE"), nullable=False)
    relation_type = Column(String, nullable=False)         # "MEMBER_OF", "ASSIGNED_TO", "LEADS_TO", "APPROVED_BY", "RESULTED_IN", "AFFECTS"
    properties = Column(JSON, default=dict)

class DecisionHistory(Base):
    """Audit trail of changes to strategic/operational decisions."""
    __tablename__ = "decision_history"

    id = Column(Integer, primary_key=True, index=True)
    decision_id = Column(Integer, ForeignKey("organizational_decisions.id", ondelete="CASCADE"), nullable=False)
    action = Column(String, nullable=False)                # "Created", "Approved", "Rejected", "Modified"
    actor = Column(String, nullable=False)                 # User email
    notes = Column(Text, nullable=True)
    timestamp = Column(DateTime, default=datetime.datetime.utcnow)

class RecommendationFeedback(Base):
    """Learning loop system tracking accepted/rejected intelligence recommendations."""
    __tablename__ = "recommendation_feedback"

    id = Column(Integer, primary_key=True, index=True)
    recommendation_text = Column(Text, nullable=False)
    context_query = Column(Text, nullable=False)
    confidence_score = Column(Float, nullable=False)
    feedback = Column(String, nullable=False)              # "accepted" or "rejected"
    weight_adjustment = Column(Float, default=0.0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


# ─── PHASE 4 MODELS ─────────────────────────────────────────────────────────

class StrategicRecommendation(Base):
    """Phase 4: AI-generated strategic executive recommendations."""
    __tablename__ = "strategic_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    question = Column(Text, nullable=False)
    recommendation = Column(Text, nullable=False)
    confidence_score = Column(Integer, default=80)
    expected_impact = Column(Text, nullable=True)
    cost_estimate = Column(String, nullable=True)
    predicted_roi = Column(String, nullable=True)
    risk_level = Column(String, default="Medium")
    category = Column(String, default="Strategic")
    alternatives = Column(JSON, default=list)
    evidence = Column(Text, nullable=True)
    status = Column(String, default="Proposed")        # Proposed / Approved / Rejected
    outcome = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class ResourceAllocation(Base):
    """Phase 4: Resource optimization analysis records."""
    __tablename__ = "resource_allocations"

    id = Column(Integer, primary_key=True, index=True)
    analysis_summary = Column(Text, nullable=True)
    team_utilization = Column(JSON, default=list)
    recommendations = Column(JSON, default=list)
    expected_productivity_gain = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class WorkforceMetric(Base):
    """Phase 4: Per-team or per-employee workforce health snapshot."""
    __tablename__ = "workforce_metrics"

    id = Column(Integer, primary_key=True, index=True)
    team_name = Column(String, nullable=False)
    employee_name = Column(String, nullable=True)
    task_load = Column(Integer, default=0)
    meeting_hours_week = Column(Float, default=0.0)
    burnout_risk = Column(String, default="Low")       # Low / Medium / High / Critical
    utilization_pct = Column(Integer, default=0)
    productivity_score = Column(Integer, default=100)
    recommendation = Column(Text, nullable=True)
    recorded_at = Column(DateTime, default=datetime.datetime.utcnow)


class ForecastResult(Base):
    """Phase 4: Organizational forecast results (project delays, resource shortages)."""
    __tablename__ = "forecast_results"

    id = Column(Integer, primary_key=True, index=True)
    forecast_type = Column(String, nullable=False)     # "project_outcomes", "resource_shortage"
    horizon_days = Column(Integer, default=30)
    predictions = Column(JSON, default=list)
    overall_risk_level = Column(String, default="Low")
    summary = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class OrganizationalHealth(Base):
    """Phase 4: Enterprise health score snapshots."""
    __tablename__ = "organizational_health"

    id = Column(Integer, primary_key=True, index=True)
    overall_score = Column(Integer, default=100)
    status = Column(String, default="Healthy")         # Excellent / Healthy / At Risk / Critical
    component_scores = Column(JSON, default=dict)
    calculated_at = Column(DateTime, default=datetime.datetime.utcnow)


class ExecutiveBriefing(Base):
    """Phase 4: Daily auto-generated executive briefings."""
    __tablename__ = "executive_briefings"

    id = Column(Integer, primary_key=True, index=True)
    health_score = Column(Integer, default=100)
    health_status = Column(String, default="Healthy")
    key_risks = Column(JSON, default=list)
    critical_decisions = Column(JSON, default=list)
    resource_issues = Column(JSON, default=list)
    project_delays = Column(JSON, default=list)
    growth_opportunities = Column(JSON, default=list)
    upcoming_deadlines = Column(JSON, default=list)
    executive_summary = Column(Text, nullable=True)
    generated_at = Column(DateTime, default=datetime.datetime.utcnow)


class SimulationRun(Base):
    """Phase 4: Full Digital Twin simulation records."""
    __tablename__ = "simulation_runs"

    id = Column(Integer, primary_key=True, index=True)
    scenario = Column(Text, nullable=False)
    scenario_type = Column(String, default="what_if")
    results = Column(JSON, default=dict)
    risk_level = Column(String, default="Medium")
    project_delay_days = Column(Integer, default=0)
    revenue_impact = Column(String, nullable=True)
    affected_teams = Column(Integer, default=0)
    affected_projects = Column(JSON, default=list)
    impact_description = Column(Text, nullable=True)
    recommended_mitigation = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class OptimizationHistory(Base):
    """Phase 4: Tracks optimization recommendations and their outcomes."""
    __tablename__ = "optimization_history"

    id = Column(Integer, primary_key=True, index=True)
    optimization_type = Column(String, nullable=False)  # "resource", "workflow", "staffing"
    action_taken = Column(Text, nullable=False)
    expected_gain = Column(String, nullable=True)
    actual_gain = Column(String, nullable=True)
    status = Column(String, default="Pending")          # Pending / Applied / Measured
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


# ─── PHASE 5 MODELS ─────────────────────────────────────────────────────────

class GovernanceEvent(Base):
    """Phase 5: Governance scan events and compliance incidents."""
    __tablename__ = "governance_events"

    id = Column(Integer, primary_key=True, index=True)
    event_type = Column(String, nullable=False)        # "governance_scan", "policy_violation", "audit"
    description = Column(Text, nullable=True)
    severity = Column(String, default="Low")           # Low / Medium / High / Critical
    action_taken = Column(Text, nullable=True)
    resolved = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class PolicyViolation(Base):
    """Phase 5: Individual policy violation records."""
    __tablename__ = "policy_violations"

    id = Column(Integer, primary_key=True, index=True)
    policy_id = Column(String, nullable=False)
    policy_name = Column(String, nullable=False)
    severity = Column(String, default="Medium")
    description = Column(Text, nullable=False)
    entity_name = Column(String, nullable=True)
    recommended_action = Column(Text, nullable=True)
    status = Column(String, default="Open")            # Open / In Progress / Resolved
    resolution_notes = Column(Text, nullable=True)
    detected_at = Column(DateTime, default=datetime.datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)


class GovernanceScore(Base):
    """Phase 5: Governance health score snapshots."""
    __tablename__ = "governance_scores"

    id = Column(Integer, primary_key=True, index=True)
    overall_score = Column(Integer, default=100)
    status = Column(String, default="Excellent")       # Excellent / Good / At Risk / Critical
    component_scores = Column(JSON, default=dict)
    total_violations = Column(Integer, default=0)
    critical_violations = Column(Integer, default=0)
    calculated_at = Column(DateTime, default=datetime.datetime.utcnow)


class MarketSignal(Base):
    """Phase 5: External market intelligence signals."""
    __tablename__ = "market_signals"

    id = Column(Integer, primary_key=True, index=True)
    category = Column(String, nullable=False)          # Competitor / Market Trend / Technology / Regulatory / Economic / Opportunity
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    impact_probability = Column(Integer, default=50)   # 0-100
    impact_level = Column(String, default="Medium")    # Low / Medium / High / Critical
    recommended_action = Column(Text, nullable=True)
    source = Column(String, nullable=True)
    tags = Column(JSON, default=list)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class MarketOpportunity(Base):
    """Phase 5: Discovered market and business opportunities."""
    __tablename__ = "market_opportunities"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    expected_revenue_impact = Column(String, nullable=True)
    confidence = Column(Integer, default=70)           # 0-100
    effort_level = Column(String, default="Medium")    # Low / Medium / High
    timeframe = Column(String, nullable=True)
    category = Column(String, default="Product")       # Product / Partnership / Revenue / Market
    status = Column(String, default="Open")            # Open / In Progress / Captured / Dismissed
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class CompetitorEvent(Base):
    """Phase 5: Competitor activity tracking."""
    __tablename__ = "competitor_events"

    id = Column(Integer, primary_key=True, index=True)
    competitor_name = Column(String, nullable=False)
    event_type = Column(String, nullable=False)        # "product_launch", "funding", "partnership", "executive_hire"
    description = Column(Text, nullable=True)
    threat_level = Column(String, default="Medium")
    strategic_response = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class ExecutiveRecommendation(Base):
    """Phase 5: Board-level executive recommendations from AI Board Advisor."""
    __tablename__ = "executive_recommendations"

    id = Column(Integer, primary_key=True, index=True)
    question = Column(Text, nullable=False)
    headline = Column(Text, nullable=False)
    confidence = Column(Integer, default=80)
    expected_impact = Column(Text, nullable=True)
    investment_priorities = Column(JSON, default=list)
    risk_exposure = Column(String, default="Medium")
    alternatives = Column(JSON, default=list)
    evidence = Column(Text, nullable=True)
    board_action = Column(String, default="Review")    # Approve / Review / Escalate / Further Analysis Required
    status = Column(String, default="Proposed")        # Proposed / Approved / Rejected
    created_at = Column(DateTime, default=datetime.datetime.utcnow)


class BoardReport(Base):
    """Phase 5: Quarterly / periodic board reports."""
    __tablename__ = "board_reports"

    id = Column(Integer, primary_key=True, index=True)
    period = Column(String, default="quarterly")       # daily / weekly / monthly / quarterly
    health_score = Column(Integer, default=100)
    executive_summary = Column(Text, nullable=True)
    key_risks = Column(JSON, default=list)
    project_status = Column(JSON, default=list)
    investment_priorities = Column(JSON, default=list)
    strategic_decisions = Column(JSON, default=list)
    growth_opportunities = Column(JSON, default=list)
    risk_summary = Column(JSON, default=dict)
    financial_indicators = Column(JSON, default=dict)
    generated_at = Column(DateTime, default=datetime.datetime.utcnow)


class ApprovalRequest(Base):
    """Phase 5: Autonomous action approval workflow requests."""
    __tablename__ = "approval_requests"

    id = Column(Integer, primary_key=True, index=True)
    action_description = Column(Text, nullable=False)
    action_type = Column(String, nullable=False)       # "resource", "strategic", "operational", "critical"
    approval_level = Column(String, default="Manager") # Manager / Executive / Board
    requested_by = Column(String, default="Nexus AI")
    status = Column(String, default="Pending")         # Pending / Approved / Rejected
    approver = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.datetime.utcnow)
    resolved_at = Column(DateTime, nullable=True)
