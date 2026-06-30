# 🌐 Nexus AI: Autonomous Enterprise Intelligence Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688.svg?style=flat&logo=fastapi)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/Frontend-React-61DAFB.svg?style=flat&logo=react)](https://reactjs.org/)
[![Database](https://img.shields.io/badge/Database-SQLite%20%2F%20SQLAlchemy-003B57.svg?style=flat&logo=sqlite)](https://www.sqlite.org/)
[![Architecture](https://img.shields.io/badge/Architecture-Multi--Agent-FF6F61.svg?style=flat)](https://github.com/Manya2302/Nexus-Ai)

Nexus AI is an advanced, multi-agent operating system designed to evolve an organization from simple task automation to an autonomous, self-governing entity. Acting as a virtual executive board, compliance officer, and autonomous workforce manager, the platform replaces siloed SaaS applications with a unified, intelligent fabric of specialized agents.

---

## 🏗️ High-Level System Architecture

Nexus AI is built on a layered, evolutionary multi-agent architecture. Lower layers focus on core execution and security, middle layers govern stateful memory and forecasting, and the top layer provides executive decision intelligence and market-aware governance.

```mermaid
flowchart BT
    subgraph Layer5["Layer 5: Board & Governance"]
        Gov[Governance Agent]
        Board[Board Advisor]
        Market[Market Intelligence]
        Sim[Simulation Twin]
    end
    
    subgraph Layer4["Layer 4: Strategy & Forecasting"]
        Health[Enterprise Health Engine]
        Resource[Resource Optimization]
        Forecast[Forecasting Agent]
    end
    
    subgraph Layer3["Layer 3: Memory & Intelligence"]
        Mem[Org Memory Agent]
        Dec[Decision Intel Agent]
        Risk[Risk Intel Agent]
        Graph[Knowledge Graph Agent]
    end
    
    subgraph Layer2["Layer 2: Secure Execution"]
        Audit[Audit & Compliance Engine]
        Vault[Credential Vault / API Integrations]
    end
    
    subgraph Layer1["Layer 1: Core Agents"]
        Chief[Chief of Staff / Router]
        ExecAgents[Execution Agents: Calendar, Meeting, Email]
    end

    Layer1 --> Layer2
    Layer2 --> Layer3
    Layer3 --> Layer4
    Layer4 --> Layer5
```

---

## 🚀 The 5 Evolutionary Phases

### Phase 1: Foundation & Orchestration (Core Execution)
Establishes the base execution capabilities, allowing users to interact with Nexus AI via voice or text prompts to perform standard business operations.
*   **Chief of Staff (Chief Agent):** The master coordinator. Parses user intents, extracts entities (dates, names, platforms), and routes tasks to specialized execution nodes.
*   **Calendar Agent:** Schedules events, manages availability, and dynamically resolves conflicts.
*   **Meeting Agent:** Prepares structured agendas, transcribes/summarizes discussions, and delegates action items.
*   **Email Agent:** Categorizes, drafts, and sends emails based on organizational context.

### Phase 2: Enterprise Integration & Security
Enables secure interactions with the external world using encrypted credentials, strict API validation, and compliance policies.
*   **Integration Manager:** Connects agents to external APIs (Google Workspace, Microsoft 365, Slack, Jira).
*   **Credential Vault:** Ensures secure handling and masking of access tokens and credentials.
*   **Audit & Compliance Engine:** Intercepts and monitors every outgoing call, logging details or blocking operations that violate permissions.

### Phase 3: Organizational Memory & Decision Intelligence
Transitions Nexus AI from a stateless task executor to a stateful system that learns from historical context.
*   **Organizational Memory Agent:** Continuously ingests meeting transcripts, execution logs, and project updates into a semantic vector space.
*   **Decision Intelligence Agent:** Evaluates proposed business choices against past outcomes, calculating confidence scores and suggesting alternatives.
*   **Risk Intelligence Agent:** Scans semantic memory for recurring bottlenecks (e.g., resource overload, vendor delays) to alert management proactively.
*   **Knowledge Graph Agent:** Maps relationships between employees, departments, tasks, and historical decisions.

### Phase 4: Strategic Operations & Digital Twin
Applies analytical and forecasting models to predict project delivery and dynamically allocate workforce capacity.
*   **Forecast Agent:** Predicts milestone completions and burn rates based on historic task velocities.
*   **Resource Optimization Agent:** Monitors workforce utilization, flags burnout risk, and suggests team reallocations.
*   **Enterprise Health Agent:** Consolidates risks, velocities, and utilization into a real-time *Enterprise Health Score* and compiles daily briefings.

### Phase 5: Autonomous Governance & Executive Board
The top layer, creating a self-governing entity capable of strategic board-level advisory and autonomous bottleneck resolution.
*   **Autonomous Governance Agent:** Monitors internal agent operations against external regulatory standards (e.g., GDPR, EU AI Act) and triggers compliance blocks.
*   **Market Intelligence Agent:** Tracks competitor movements and macroeconomic signals, correlating external opportunities with internal capabilities.
*   **Executive Board Advisor:** Synthesizes multi-departmental intelligence to output quarterly board reports and evaluate high-impact scenarios.
*   **Autonomous Optimization Agent:** Proposes and executes efficiency updates (e.g., workflow changes) with multi-tiered approval checks.
*   **Enterprise Simulation Agent:** Runs "what-if" scenarios (Digital Twin) for strategic events, such as acquisitions or expansions.

---

## 📂 Project Structure

```directory
Nexus-AI/
├── backend/
│   ├── app/
│   │   ├── agents/                   # Agent Architectures & Core Engines
│   │   │   ├── chief_of_staff.py     # Master Router & Entity Extractor
│   │   │   ├── calendar_agent.py     # Scheduling Logic
│   │   │   ├── meeting_agent.py      # Meeting & Transcript Summarization
│   │   │   ├── email_agent.py        # Mail Drafts & Operations
│   │   │   ├── memory_agent.py       # Semantic Vector Database Ingestion
│   │   │   ├── decision_agent.py     # Confidence Scores & Alternatives Evaluator
│   │   │   ├── risk_agent.py         # Systemic Risk Identifier
│   │   │   ├── forecasting_agent.py  # Burn Rates & Milestone Estimations
│   │   │   ├── resource_agent.py     # Workforce & Burnout Optimizer
│   │   │   ├── health_engine.py      # Enterprise Health Score Generator
│   │   │   ├── governance_agent.py   # Regulatory Auditing (GDPR/EU AI Act)
│   │   │   ├── market_agent.py       # Web Signals & Competitor Analytics
│   │   │   ├── board_advisor.py      # Synthesizer of Executive Reports
│   │   │   ├── optimization_agent.py # Structural Process Enhancer
│   │   │   ├── simulation_agent.py   # "What-if" Scenario Simulator
│   │   │   ├── graph_agent.py        # Knowledge Graph Traverser
│   │   │   └── registry.py           # Agent Definitions & Registry
│   │   ├── routers/                  # API Gateways & Route Definitions
│   │   │   ├── auth.py               # Credentials & JWT Security
│   │   │   ├── agents.py             # Agent Status & Controls
│   │   │   ├── tasks.py              # Task Creation & Execution Logs
│   │   │   ├── integrations.py       # API Hookups
│   │   │   ├── audit_logs.py         # Security Logs Reader
│   │   │   ├── workflows.py          # Workflow Orchestrator
│   │   │   ├── intelligence.py       # Decision & Risk endpoints
│   │   │   └── phase5.py             # Governance, Market & Simulation API
│   │   ├── services/                 # Business Logic & Infrastructure Support
│   │   │   ├── credential_vault.py   # Encryption Vault
│   │   │   ├── workflow_engine.py    # Multi-agent Choreography Engine
│   │   │   └── health_monitor.py     # Agent System Health Watcher
│   │   ├── config.py                 # Core Configurations (Ollama, SQLite)
│   │   ├── database.py               # SQLAlchemy Database Engine Setup
│   │   ├── models.py                 # Relational Schemas (SQLite)
│   │   ├── schemas.py                # Pydantic Request/Response Serializers
│   │   └── main.py                   # FastAPI Application Entry & Database Seeding
│   ├── requirements.txt              # Backend Package Dependencies
│   └── verify_phase1.py              # Phase 1 Verification Scripts
├── frontend/
│   ├── src/
│   │   ├── components/               # Tactical Dashboard Interfaces
│   │   │   ├── Dashboard.tsx         # Central Hub UI
│   │   │   ├── IntegrationsHub.tsx   # Visual API Manager
│   │   │   ├── AuditLogs.tsx         # Compliance & Access Ledger
│   │   │   ├── MemoryCenter.tsx      # Semantic Search Searchpad
│   │   │   ├── DecisionCenter.tsx    # Advisor consultation UI
│   │   │   ├── RiskCenter.tsx        # Risk matrices and heatmaps
│   │   │   ├── AnalyticsCenter.tsx   # Executive Charts (Burn Rate, Utilization)
│   │   │   ├── GraphExplorer.tsx     # Visual Knowledge Graph Traversal
│   │   │   ├── GovernanceCenter.tsx  # Compliance scores & rules
│   │   │   ├── MarketIntelligence.tsx# Competitor tracker feed
│   │   │   ├── BoardAdvisorCenter.tsx# Quarterly report builder & chat interface
│   │   │   ├── OptimizationSimCenter.tsx # Process optimizer triggers
│   │   │   └── DigitalTwin.tsx       # What-if parameter simulator
│   │   ├── services/                 # API client utilities (Axios)
│   │   ├── types/                    # TypeScript interfaces
│   │   ├── App.tsx                   # Main Routing & Dashboard Hub
│   │   └── index.css                 # Styling & Design Tokens
│   ├── index.html                    # Single Page App wrapper
│   ├── package.json                  # Frontend Configuration
│   └── vite.config.ts                # Vite Bundler Configuration
└── docs/                             # Full-length Documentation Assets
```

---

## 🔄 Core Workflows & Information Flows

### 1. Request Dispatching Flow (Phases 1 & 2)
The baseline execution model intercepts requests, determines the target agent, checks compliance logs, and interfaces with the safe workspace adapters.

```mermaid
sequenceDiagram
    autonumber
    actor Exec as Executive / User
    participant Chief as Chief of Staff
    participant ExecAgent as Target Agent
    participant Audit as Audit Engine
    participant Ext as External Workspace

    Exec->>Chief: "Schedule sync and draft retrospective email"
    Chief->>Chief: Extract Intents & Dates
    Chief->>ExecAgent: Delegate Calendar / Email Task
    ExecAgent->>Audit: Propose Action (Write/Send)
    alt Action is Permitted
        Audit-->>ExecAgent: Allowed
        ExecAgent->>Ext: Dispatch API Request
        Ext-->>ExecAgent: API Response
        ExecAgent-->>Chief: Complete Status
    else Action is Denied
        Audit-->>ExecAgent: Denied (Policy Violation)
        ExecAgent-->>Chief: Task Terminated with Warning
    end
    Chief-->>Exec: Return Execution Logs
```

### 2. Organizational Memory & Intelligence Flow (Phase 3)
As operations are carried out, execution reports are compiled, digested, and prepared for future decision support.

```mermaid
graph LR
    subgraph DataIngest["Data Ingest"]
        logs[Execution Logs] --> Mem[Memory Agent]
        notes[Meeting Notes] --> Mem
        tasks[Task Outcomes] --> Mem
    end
    
    Mem --> VecDB[(Semantic Vector Database)]
    
    subgraph AnalysisQuery["Analysis & Query"]
        VecDB --> DecisionAgent[Decision Intel Agent]
        VecDB --> RiskAgent[Risk Intel Agent]
    end

    DecisionAgent -->|Confidence & Impacts| UI[Executive Dashboard]
    RiskAgent -->|Systemic Alerts| UI
```

### 3. Governance, Market Tracking & Simulation Flow (Phase 5)
Layer 5 blends external macroeconomic environments with internal capabilities to guide the executive board.

```mermaid
graph TD
    subgraph ExternalInputs["External Inputs"]
        WS[Macro Web Signals] --> Market[Market Intel Agent]
        Comp[Competitor Feeds] --> Market
    end

    subgraph InternalInputs["Internal Inputs"]
        Metrics[Enterprise Metrics] --> Opt[Autonomous Optimization Agent]
        Twin[Simulation Twin] --> Opt
        Rules[Compliance Rules] --> Gov[Governance Agent]
    end

    Market -->|Threats / Opportunities| Board[Executive Board Advisor]
    Gov -->|Compliance Score| Board
    Opt -->|Suggested Reallocations| Board

    Board --> Report[Quarterly Board Report]
    Board --> Priorities[Investment Priorities Matrix]
```

---

## 🗄️ Database Schema Outline

The system uses a relational SQLite database (managed via SQLAlchemy). Key tables include:

| Domain | Table Name | Key Fields | Description |
| :--- | :--- | :--- | :--- |
| **Identity & Access** | `User` | `id`, `email`, `hashed_password`, `role`, `preferences` | Stores organizational roles (e.g., Executive, Manager). |
| **Execution Hub** | `Agent` | `id`, `name`, `role`, `status`, `capabilities` | Registers and manages active agents. |
| | `Task` | `id`, `title`, `description`, `status`, `assigned_to` | Holds tasks queued for execution. |
| | `WorkflowStep` | `id`, `workflow_id`, `agent_name`, `action`, `status` | Orchestrates multi-agent pipelines. |
| **Security & Integrations** | `Integration` | `id`, `name`, `platform_type`, `category`, `description` | Details enabled workspace tools. |
| | `Credential` | `id`, `integration_id`, `encrypted_token`, `expires_at` | Secure encrypted API token store. |
| | `AuditLog` | `id`, `timestamp`, `agent_name`, `action`, `status`, `details` | Stores history of all agent activities. |
| **Memory & Risk** | `MemoryEntry` | `id`, `title`, `content`, `category`, `metadata_json` | Holds semantic entries for vector lookup. |
| | `DecisionLog` | `id`, `query`, `recommendation`, `confidence_score` | Records queries, outputs, and confidence rates. |
| | `RiskProfile` | `id`, `title`, `category`, `severity`, `status` | Lists systemic corporate or timeline risks. |
| **Phase 5 Boards** | `GovernanceEvent` | `id`, `rule_name`, `check_status`, `compliance_score` | Logs overall system compliance stats. |
| | `MarketSignal` | `id`, `source`, `title`, `sentiment`, `impact_score` | Gathers parsed web/competitor events. |
| | `ExecutiveRecommendation` | `id`, `title`, `details`, `priority`, `status` | Captures strategic plans issued by the board advisor. |
| | `SimulationRun` | `id`, `scenario_type`, `parameters`, `projected_outcome` | Houses results of what-if Digital Twin runs. |

---

## 🛠️ Conceptual Getting Started

*This section provides a structural guide to setting up and understanding the codebase in a development sandbox.*

### Prerequisites
*   **Python 3.10+**
*   **Node.js 18+** & **npm**
*   **Local LLM Engine** (e.g., Ollama running Llama 3 or fallback mock simulation)

### 1. Backend Setup
1.  Navigate to the backend directory:
    ```bash
    cd backend
    ```
2.  Create and activate a virtual environment:
    ```bash
    python -m venv venv
    source venv/bin/activate  # On Windows: venv\Scripts\activate
    ```
3.  Install dependencies:
    ```bash
    pip install -r requirements.txt
    ```
4.  Initialize the database and seed initial configurations:
    ```bash
    python -c "from app.database import Base, engine; Base.metadata.create_all(bind=engine)"
    ```
5.  Start the FastAPI application:
    ```bash
    uvicorn app.main:app --reload --port 8000
    ```
    *Access the interactive API docs at `http://localhost:8000/docs`.*

### 2. Frontend Setup
1.  Navigate to the frontend directory:
    ```bash
    cd ../frontend
    ```
2.  Install dependencies:
    ```bash
    npm install
    ```
3.  Launch the development server:
    ```bash
    npm run dev
    ```
    *Open `http://localhost:5173` to interact with the Nexus AI dashboards.*

---

## 💡 Architectural Highlights & Use Cases

### 1. Eradicating Workspace Overhead
*   **Challenge:** Staff members spending hours scheduling, summarizing, and dispatching.
*   **Nexus AI Approach:** The **Chief of Staff** orchestrates the **Calendar** and **Meeting** agents to analyze availability, establish links, write actionable summaries, and log task details autonomously.

### 2. Guarding Compliance Boundaries
*   **Challenge:** Accidental leakage of confidential data over active workspace integrations.
*   **Nexus AI Approach:** Every outbound event passes through the **Audit Engine**. When a private entity is parsed, the **Governance Agent** matches it against policy templates (e.g., data residency rules) and forces a block prior to transmitting the payload.

### 3. Digital Twin Strategy Runs
*   **Challenge:** Risk planning for large events (e.g. team expansions, market shifts) is often reactive.
*   **Nexus AI Approach:** Executives use the **Simulation Agent** to run high-load forecasts. The system queries historic project velocities and computes project delays under simulated stress factors, giving boards accurate risk scores.

---
*Nexus AI represents the evolution of the corporate workspace — turning passive databases into an active, self-governing intelligence ecosystem.*
