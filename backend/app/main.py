from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import logging
from .config import settings
from .database import engine, Base, SessionLocal
from .models import User, Integration, AgentHealthMetric, StrategicRecommendation, WorkforceMetric, ForecastResult, OrganizationalHealth, ExecutiveBriefing, SimulationRun, OptimizationHistory
from .routers import auth, agents, tasks, voice
from .routers import integrations as integrations_router
from .routers import audit_logs, workflows, oauth as oauth_router
from .routers import intelligence as intelligence_router
from .routers import phase5 as phase5_router
from .agents.registry import seed_agents
from .routers.auth import get_password_hash

# ─── Suppress noisy polling GET 200 logs ─────────────────────────────────────
class _SuppressPollingFilter(logging.Filter):
    """Only allow access log entries that are errors or non-GET writes."""
    _NOISY_PATHS = {
        "/api/v1/tasks/",
        "/api/v1/auth/me/conversations",
        "/api/v1/agents/",
    }

    def filter(self, record: logging.LogRecord) -> bool:
        msg = record.getMessage()
        # Always show non-200 responses (errors, writes)
        if " 200 " not in msg and " 204 " not in msg:
            return True
        # Suppress successful GET polls on known chatty endpoints
        if '"GET ' in msg:
            for path in self._NOISY_PATHS:
                if path in msg:
                    return False
            # Also suppress task log polling  e.g. GET /api/v1/tasks/14/logs
            if '"/api/v1/tasks/' in msg and "/logs" in msg:
                return False
        return True

# Attach filter to uvicorn access logger
_access_logger = logging.getLogger("uvicorn.access")
_access_logger.addFilter(_SuppressPollingFilter())


# Initialize Database — all tables including Phase 2
Base.metadata.create_all(bind=engine)

def seed_phase3_data(db):
    import datetime
    from .models import OrganizationalMemory, MeetingInsight, ProjectInsight, OrganizationalDecision, OrganizationalRisk
    
    # 1. Seed Organizational Memory
    if db.query(OrganizationalMemory).count() == 0:
        memories = [
            {
                "title": "Project Phoenix Scope Alignment",
                "content": "Agreed to prioritize pgvector and SQLite local development. High-level planning complete. Sarah Connor nominated as lead developer.",
                "category": "decision", "source": "Google Meet",
                "metadata_json": {"project": "Project Phoenix", "participants": ["John Doe", "Sarah Connor"]}
            },
            {
                "title": "Vulnerability identified in email dispatcher",
                "content": "Security review flagged plain text SMTP logging. The team decided to enforce AES-256 vault encryption for all integration credentials.",
                "category": "technical", "source": "Audit Log",
                "metadata_json": {"severity": "High", "remediation": "Completed"}
            },
            {
                "title": "Q3 Roadmap delay decision",
                "content": "Milestones delayed by 3 weeks due to testing backlog and resource constraints in the QA team.",
                "category": "decision", "source": "Teams",
                "metadata_json": {"project": "Project Phoenix", "approved_by": "John Doe"}
            },
            {
                "title": "Sprint 13 Review Meeting Outcome",
                "content": "Demonstrated integration credentials vault. Action items assigned: Sarah Connor to implement pgvector DB migrations; John Doe to write project executive reports.",
                "category": "meeting", "source": "Google Meet",
                "metadata_json": {"sprint": 13, "velocity": "normal"}
            }
        ]
        for m in memories:
            db.add(OrganizationalMemory(**m))
        db.commit()

    # 2. Seed Meeting Insights
    if db.query(MeetingInsight).count() == 0:
        meetings = [
            {
                "meeting_title": "Project Phoenix Delay Retrospective",
                "platform": "Google Meet",
                "transcript": "John: We need to explain why Sprint 13 was delayed. Sarah: The testing backlog was huge, and we didn't have enough QA developers. John: Okay, let's delay the launch by 3 weeks to fix the QA backlog.",
                "summary": "Retrospective on Sprint 13 delay. Identified testing backlog and QA resource shortage as primary causes.",
                "decisions": ["Postpone Project Phoenix launch by 3 weeks to clear testing backlog"],
                "action_items": [{"task": "Shift developers to QA review", "owner": "Sarah Connor"}],
                "meeting_date": datetime.datetime.utcnow() - datetime.timedelta(days=2)
            }
        ]
        for mt in meetings:
            db.add(MeetingInsight(**mt))
        db.commit()

    # 3. Seed Project Insights
    if db.query(ProjectInsight).count() == 0:
        projects = [
            {
                "project_name": "Project Phoenix", "status": "At Risk", "velocity": 0.78,
                "delayed_milestones": [{"name": "Core Backend API", "days_delayed": 14, "reason": "Testing backlog"}],
                "resource_utilization": {"Sarah Connor": 95, "John Doe": 60}, "risk_score": 65
            },
            {
                "project_name": "Core Platform API", "status": "On Track", "velocity": 0.94,
                "delayed_milestones": [], "resource_utilization": {"Sarah Connor": 80}, "risk_score": 15
            }
        ]
        for p in projects:
            db.add(ProjectInsight(**p))
        db.commit()

    # 4. Seed Organizational Decisions
    if db.query(OrganizationalDecision).count() == 0:
        decisions = [
            {
                "title": "Expand Engineering Team",
                "description": "Question asked: 'Should we increase engineering headcount?'\nRecommendation: Increase Engineering headcount by 3 senior developers for Team Alpha.",
                "category": "Strategic",
                "status": "Approved",
                "approved_by": "John Doe",
                "impact": "Reduces task completion times by 25% and stabilizes the sprint backlog.",
                "alternatives": [
                    "Reallocate 2 developers from secondary projects to Team Alpha.",
                    "Outsource backend engineering tasks."
                ],
                "confidence_score": 85,
                "outcome": "15% Productivity Increase in Team Alpha.",
                "success_metrics": {"productivity_increase": "15%", "sprint_completion_rate": "98%"}
            }
        ]
        for d in decisions:
            db.add(OrganizationalDecision(**d))
        db.commit()

# Seed default data
db = SessionLocal()
try:
    # Seed agents
    seed_agents(db)

    # Seed default admin user
    admin_user = db.query(User).filter(User.email == "admin@nexus.ai").first()
    if not admin_user:
        new_admin = User(
            name="Nexus Executive",
            email="admin@nexus.ai",
            hashed_password=get_password_hash("password123"),
            role="executive",
            preferences={
                "meeting_time": "10:00 AM - 4:00 PM",
                "communication_style": "concise",
                "weekly_focus": "Engineering Velocity"
            }
        )
        db.add(new_admin)
        db.commit()

    # ─── Phase 2: Seed default Integration catalog ───────────────────────────
    # Clear any old Zoom integration
    zoom_integ = db.query(Integration).filter(Integration.platform_type == "zoom").first()
    if zoom_integ:
        db.delete(zoom_integ)
        db.commit()

    DEFAULT_INTEGRATIONS = [
        {"name": "Google Calendar", "platform_type": "google_calendar", "category": "meeting",       "icon": "📅", "description": "Schedule events, manage availability, and generate Google Meet links."},
        {"name": "Gmail",           "platform_type": "gmail",           "category": "email",         "icon": "📧", "description": "Send emails, manage drafts, and track message delivery."},
        {"name": "Google Meet",     "platform_type": "google_meet",     "category": "meeting",       "icon": "📹", "description": "Create and manage Google Meet video conferences with join links."},
        {"name": "Microsoft Teams", "platform_type": "microsoft_teams", "category": "communication","icon": "👥", "description": "Create Teams meetings and manage calendar events via Microsoft Graph."},
        {"name": "Outlook",         "platform_type": "outlook",         "category": "email",         "icon": "📨", "description": "Send emails and manage calendar via Microsoft 365."},
        {"name": "Slack",           "platform_type": "slack",           "category": "communication","icon": "💬", "description": "Post messages to channels and send direct messages."},
        {"name": "Jira",            "platform_type": "jira",            "category": "productivity",  "icon": "🎯", "description": "Create and manage Jira issues, sprints, and project boards."},
    ]
    for data in DEFAULT_INTEGRATIONS:
        existing = db.query(Integration).filter(Integration.platform_type == data["platform_type"]).first()
        if not existing:
            db.add(Integration(**data))
    db.commit()

    # ─── Phase 2: Seed agent health metric stubs ─────────────────────────────
    AGENT_NAMES = [
        "Chief of Staff Agent",
        "Meeting Agent",
        "Calendar Agent",
        "Email Agent",
        "Organizational Memory Agent",
        "Decision Intelligence Agent",
        "Risk Intelligence Agent",
        "Organizational Analytics Agent",
        "Knowledge Graph Agent"
    ]
    for name in AGENT_NAMES:
        existing = db.query(AgentHealthMetric).filter(AgentHealthMetric.agent_name == name).first()
        if not existing:
            db.add(AgentHealthMetric(agent_name=name))
    db.commit()

    # ─── Phase 2: Seed agent integration permissions ─────────────────────────
    from .models import IntegrationPermission
    integrations = db.query(Integration).all()
    for integration in integrations:
        for name in AGENT_NAMES:
            existing = db.query(IntegrationPermission).filter(
                IntegrationPermission.integration_id == integration.id,
                IntegrationPermission.agent_name == name
            ).first()
            if not existing:
                db.add(IntegrationPermission(
                    integration_id=integration.id,
                    agent_name=name,
                    permission_type="write",
                    is_granted=True,
                    granted_by="System"
                ))
    db.commit()

    # Seed Phase 3 Data
    seed_phase3_data(db)

except Exception as e:
    print(f"Error seeding database: {e}")
    db.rollback()
finally:
    db.close()


# ─── FastAPI App ──────────────────────────────────────────────────────────────

app = FastAPI(
    title=settings.PROJECT_NAME,
    description="Nexus AI – Autonomous Enterprise Governance, Market Intelligence & Executive AI Board Platform (Phase 5)",
    version="5.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Phase 1 Routers
app.include_router(auth.router, prefix=settings.API_V1_STR)
app.include_router(agents.router, prefix=settings.API_V1_STR)
app.include_router(tasks.router, prefix=settings.API_V1_STR)
app.include_router(voice.router, prefix=settings.API_V1_STR)

# Phase 2 Routers
app.include_router(integrations_router.router, prefix=settings.API_V1_STR)
app.include_router(audit_logs.router, prefix=settings.API_V1_STR)
app.include_router(workflows.router, prefix=settings.API_V1_STR)
app.include_router(oauth_router.router, prefix=settings.API_V1_STR)

# Phase 3 Routers
app.include_router(intelligence_router.router, prefix=settings.API_V1_STR)

# Phase 5 Routers
app.include_router(phase5_router.router, prefix=settings.API_V1_STR)


@app.get("/")
def root():
    return {
        "status": "online",
        "system": settings.PROJECT_NAME,
        "version": "5.0.0",
        "phase": "Phase 5 – Autonomous Enterprise Governance, Market Intelligence & Executive AI Board",
        "llm_mode": "Mock LLM Fallback" if settings.USE_MOCK_LLM else f"Ollama ({settings.OLLAMA_MODEL})",
        "capabilities": [
            "Autonomous Governance", "Policy Compliance", "Market Intelligence",
            "Competitor Tracking", "Executive AI Board Advisor", "Board Reports",
            "Strategic Simulation", "Autonomous Optimization", "Approval Workflows",
            "Strategic Intelligence", "Resource Optimization", "Organizational Forecasting",
            "Workforce Intelligence", "Enterprise Health Engine", "Digital Twin",
            "Organizational Memory", "Decision Intelligence", "Risk Intelligence"
        ]
    }
