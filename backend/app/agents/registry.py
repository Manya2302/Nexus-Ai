from sqlalchemy.orm import Session
from ..models import Agent

DEFAULT_AGENTS = [
    {
        "name": "Chief of Staff Agent",
        "description": "Central decision-making layer. Responsible for intent understanding, task decomposition, agent selection, and workflow orchestration.",
        "capabilities": ["Intent analysis", "Task planning", "Multi-agent coordination", "Context management"],
        "status": "active",
        "version": "1.3.0",
        "health_state": "healthy",
        "input_requirements": "High-level enterprise task descriptions or requests.",
        "output_format": "Structured execution plans and direct responses."
    },
    {
        "name": "Meeting Agent",
        "description": "Extracts action items, drafts meeting agendas, summarizes discussions, and prepares meeting intelligence reports.",
        "capabilities": ["Meeting transcription analysis", "Action item extraction", "Agenda generation", "Decision log updates"],
        "status": "active",
        "version": "1.0.2",
        "health_state": "healthy",
        "input_requirements": "Meeting transcript, rough notes, or scheduling parameters.",
        "output_format": "Formatted summaries, structured action items list."
    },
    {
        "name": "Calendar Agent",
        "description": "Coordinates scheduling, handles conflict resolution, and optimizes time management across teams.",
        "capabilities": ["Schedule lookups", "Conflict resolution", "Optimal time slots detection", "Calendar invites dispatch"],
        "status": "active",
        "version": "1.1.0",
        "health_state": "healthy",
        "input_requirements": "Participants list, duration, date ranges, and urgency.",
        "output_format": "Scheduled time slots and confirmation status."
    },
    {
        "name": "Email Agent",
        "description": "Drafts professional emails, categorizes incoming messages, and prepares follow-ups.",
        "capabilities": ["Email drafting", "Email categorization", "Tone adjustment", "Priority assessment"],
        "status": "active",
        "version": "1.0.0",
        "health_state": "healthy",
        "input_requirements": "Recipient, context, objective, and tone preference.",
        "output_format": "Draft email copy or message priority tag."
    },
    {
        "name": "Organizational Memory Agent",
        "description": "Long-term organizational memory. Indexes decisions, meetings, project updates, tasks, and communications, allowing semantic search.",
        "capabilities": ["Long-term memory indexing", "Semantic retrieval", "Context synthesis", "Historical event analysis"],
        "status": "active",
        "version": "1.0.0",
        "health_state": "healthy",
        "input_requirements": "Queries about historical events, decisions, meetings, or project delays.",
        "output_format": "Detailed synthesized explanations of past organizational states."
    },
    {
        "name": "Decision Intelligence Agent",
        "description": "Formulates strategic recommendation frameworks. Evaluates projects, timeline status, and team capacity to advise leadership.",
        "capabilities": ["Recommendation framework execution", "Scenario planning", "Alternatives modeling", "Confidence scoring"],
        "status": "active",
        "version": "2.0.0",
        "health_state": "healthy",
        "input_requirements": "Decision questions regarding launches, headcounts, budgets, or team workloads.",
        "output_format": "AI Recommendation Framework: Recommendation, Confidence, Evidence, Alternatives, Impact, Risk Level."
    },
    {
        "name": "Risk Intelligence Agent",
        "description": "Monitors team capacity, backlog size, and task durations to proactively predict delays, burnout, and conflicts.",
        "capabilities": ["Workload bottleneck prediction", "Risk level scoring", "Integration audit scans", "Mitigation recommendation"],
        "status": "active",
        "version": "1.0.0",
        "health_state": "healthy",
        "input_requirements": "Operational database signals (open tasks, integration health, historical times).",
        "output_format": "Active risks list with scores (0-100) and mitigation suggestions."
    },
    {
        "name": "Organizational Analytics Agent",
        "description": "Generates executive, team, and project velocity analytics. Synthesizes operational trends and latency metrics.",
        "capabilities": ["Performance analytics aggregation", "Project velocity tracking", "Agent utilization reporting", "Latency tracking"],
        "status": "active",
        "version": "1.0.0",
        "health_state": "healthy",
        "input_requirements": "Task volumes, workflow runs, meeting counts, and response logs.",
        "output_format": "Multi-dimensional dashboard metrics (Executive, Operational, Team, Project, Agent)."
    },
    {
        "name": "Knowledge Graph Agent",
        "description": "Maps entity relationships (Employee ➔ Project ➔ Meeting ➔ Decision ➔ Task ➔ Outcome) to visualize organizational connections.",
        "capabilities": ["Graph relationship indexing", "Entity connection queries", "Path tracing", "Affected department search"],
        "status": "active",
        "version": "1.0.0",
        "health_state": "healthy",
        "input_requirements": "Requests for relational paths between team members, tasks, and decisions.",
        "output_format": "Nodes and edges data for explorer rendering; text answers to relational queries."
    }
]

def seed_agents(db: Session):
    for agent_data in DEFAULT_AGENTS:
        existing = db.query(Agent).filter(Agent.name == agent_data["name"]).first()
        if not existing:
            new_agent = Agent(
                name=agent_data["name"],
                description=agent_data["description"],
                capabilities=agent_data["capabilities"],
                status=agent_data["status"],
                version=agent_data["version"],
                health_state=agent_data["health_state"],
                input_requirements=agent_data["input_requirements"],
                output_format=agent_data["output_format"]
            )
            db.add(new_agent)
        else:
            existing.version = agent_data["version"]
            existing.health_state = agent_data["health_state"]
            existing.capabilities = agent_data["capabilities"]
            existing.input_requirements = agent_data["input_requirements"]
            existing.output_format = agent_data["output_format"]
            existing.description = agent_data["description"]
            
    db.commit()

def get_active_agents(db: Session):
    return db.query(Agent).filter(Agent.status == "active").all()
