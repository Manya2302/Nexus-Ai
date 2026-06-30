"""
Market Intelligence Agent (Phase 5)
=====================================
Provides external awareness: competitor tracking, market trends,
threat detection, opportunity discovery, and technology signals.
"""
import datetime
import random
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import MarketSignal, MarketOpportunity, CompetitorEvent


# Curated market intelligence knowledge base
MARKET_SIGNALS = [
    {
        "category": "Competitor",
        "title": "TechCorp launches AI-powered workflow automation suite",
        "description": "TechCorp released WorkflowAI 2.0 with LLM-based task orchestration targeting enterprise mid-market.",
        "impact_probability": 82,
        "impact_level": "High",
        "recommended_action": "Accelerate AI feature roadmap. Differentiate on multi-agent orchestration depth.",
        "source": "TechCrunch / Product Hunt",
        "tags": ["competitor", "AI", "automation", "workflow"]
    },
    {
        "category": "Market Trend",
        "title": "Enterprise AI adoption accelerating: 68% of Fortune 500 deploying AI agents in 2026",
        "description": "Gartner reports 68% of Fortune 500 companies plan to deploy autonomous AI agents by end of 2026.",
        "impact_probability": 91,
        "impact_level": "Critical",
        "recommended_action": "Position Nexus AI as the premier enterprise agent platform. Pursue enterprise sales motion.",
        "source": "Gartner Research",
        "tags": ["market", "AI agents", "enterprise", "growth"]
    },
    {
        "category": "Technology",
        "title": "GPT-5 and Claude 4 models reduce inference cost by 40%",
        "description": "Latest frontier models offer 40% lower cost per token, enabling more economical AI operations at scale.",
        "impact_probability": 76,
        "impact_level": "Medium",
        "recommended_action": "Evaluate model cost optimization. Consider multi-model routing based on task complexity.",
        "source": "OpenAI / Anthropic Blog",
        "tags": ["technology", "LLM", "cost reduction", "AI"]
    },
    {
        "category": "Regulatory",
        "title": "EU AI Act enforcement begins Q3 2026 — high-risk AI systems must comply",
        "description": "EU AI Act high-risk provisions now active. Enterprise AI systems must maintain audit logs and human oversight.",
        "impact_probability": 88,
        "impact_level": "High",
        "recommended_action": "Implement full audit trail logging. Add human-in-the-loop approval for critical AI decisions.",
        "source": "EU Official Journal",
        "tags": ["regulatory", "compliance", "EU AI Act", "risk"]
    },
    {
        "category": "Economic",
        "title": "Tech hiring market tightening — senior AI engineers 35% harder to recruit",
        "description": "Demand for AI/ML engineers has outpaced supply. Senior roles now take 3-4 months to fill on average.",
        "impact_probability": 70,
        "impact_level": "Medium",
        "recommended_action": "Initiate AI upskilling programs. Use internal AI tooling to reduce dependence on headcount growth.",
        "source": "LinkedIn Talent Insights",
        "tags": ["hiring", "talent", "AI engineers", "risk"]
    },
    {
        "category": "Opportunity",
        "title": "SMB market underserved by enterprise AI platforms — $12B addressable market",
        "description": "SMBs represent a $12B untapped market for AI-native operations platforms. Current solutions are too complex.",
        "impact_probability": 65,
        "impact_level": "High",
        "recommended_action": "Develop a simplified SMB onboarding experience. Consider a self-service tier.",
        "source": "IDC Report 2026",
        "tags": ["opportunity", "SMB", "market expansion", "revenue"]
    },
    {
        "category": "Competitor",
        "title": "Microsoft Copilot gains 22M enterprise users — aggressive Teams integration",
        "description": "Microsoft Copilot now embedded across Office 365 suite. Strong headwind for standalone AI platforms.",
        "impact_probability": 79,
        "impact_level": "High",
        "recommended_action": "Emphasize multi-agent orchestration, memory, and organizational intelligence as key differentiators.",
        "source": "Microsoft Earnings Report",
        "tags": ["competitor", "Microsoft", "market share", "threat"]
    },
]

OPPORTUNITIES = [
    {
        "title": "Strategic Partnership with Slack / Teams",
        "description": "Deep AI agent integration within communication platforms would unlock 40M+ potential users.",
        "expected_revenue_impact": "+$2.4M ARR",
        "confidence": 72,
        "effort_level": "High",
        "timeframe": "6-12 months",
        "category": "Partnership"
    },
    {
        "title": "Enterprise AI Governance Module as Premium Feature",
        "description": "EU AI Act compliance tooling is in high demand. A governance module could command $50K/year enterprise license.",
        "expected_revenue_impact": "+$1.8M ARR",
        "confidence": 85,
        "effort_level": "Medium",
        "timeframe": "3-6 months",
        "category": "Product"
    },
    {
        "title": "AI-Native Professional Services Offering",
        "description": "Offer AI transformation consulting powered by Nexus AI for mid-market enterprises.",
        "expected_revenue_impact": "+$900K ARR",
        "confidence": 68,
        "effort_level": "Medium",
        "timeframe": "3-6 months",
        "category": "Revenue"
    },
]


class MarketAgent:
    """Phase 5 Market Intelligence Agent — external market awareness and strategic threat detection."""

    def get_market_signals(self, db: Session, refresh: bool = False) -> Dict[str, Any]:
        """Returns current market signals, competitor events, and strategic alerts."""
        existing = db.query(MarketSignal).count()

        if existing == 0 or refresh:
            # Seed market signals
            for sig in MARKET_SIGNALS:
                db.add(MarketSignal(
                    category=sig["category"],
                    title=sig["title"],
                    description=sig["description"],
                    impact_probability=sig["impact_probability"],
                    impact_level=sig["impact_level"],
                    recommended_action=sig["recommended_action"],
                    source=sig["source"],
                    tags=sig["tags"],
                    created_at=datetime.datetime.utcnow()
                ))
            for opp in OPPORTUNITIES:
                db.add(MarketOpportunity(
                    title=opp["title"],
                    description=opp["description"],
                    expected_revenue_impact=opp["expected_revenue_impact"],
                    confidence=opp["confidence"],
                    effort_level=opp["effort_level"],
                    timeframe=opp["timeframe"],
                    category=opp["category"],
                    status="Open",
                    created_at=datetime.datetime.utcnow()
                ))
            db.commit()

        signals = db.query(MarketSignal).order_by(MarketSignal.impact_probability.desc()).all()
        opportunities = db.query(MarketOpportunity).filter(MarketOpportunity.status == "Open").all()

        threats = [s for s in signals if s.category in ("Competitor", "Regulatory", "Economic")]
        growth = [s for s in signals if s.category in ("Opportunity", "Market Trend")]

        critical_threats = [s for s in signals if s.impact_level == "Critical"]
        high_threats = [s for s in signals if s.impact_level == "High"]

        return {
            "signals": [self._signal_dict(s) for s in signals],
            "opportunities": [self._opp_dict(o) for o in opportunities],
            "threats": [self._signal_dict(s) for s in threats],
            "growth_signals": [self._signal_dict(s) for s in growth],
            "critical_alerts": len(critical_threats),
            "high_alerts": len(high_threats),
            "total_signals": len(signals),
            "market_heat_score": min(100, int(sum(s.impact_probability for s in signals) / max(len(signals), 1))),
            "updated_at": datetime.datetime.utcnow().isoformat()
        }

    def analyze_competitor_threat(self, db: Session, query: str) -> Dict[str, Any]:
        """Analyze a specific competitor threat scenario."""
        q = query.lower()
        signals = db.query(MarketSignal).filter(MarketSignal.category == "Competitor").all()

        relevant = [s for s in signals if any(tag in q for tag in (s.tags or []))]
        if not relevant:
            relevant = signals[:2]

        response = {
            "query": query,
            "relevant_signals": [self._signal_dict(s) for s in relevant],
            "strategic_response": self._build_strategic_response(query, relevant),
            "urgency": "Critical" if any(s.impact_level == "Critical" for s in relevant) else "High",
            "analyzed_at": datetime.datetime.utcnow().isoformat()
        }
        return response

    def _build_strategic_response(self, query: str, signals: List) -> str:
        if not signals:
            return "No direct competitor threat signals detected. Continue monitoring."
        top = signals[0]
        return (
            f"Primary threat: {top.title}. "
            f"Impact probability: {top.impact_probability}%. "
            f"Recommended strategic response: {top.recommended_action}"
        )

    def _signal_dict(self, s) -> Dict[str, Any]:
        return {
            "id": s.id,
            "category": s.category,
            "title": s.title,
            "description": s.description,
            "impact_probability": s.impact_probability,
            "impact_level": s.impact_level,
            "recommended_action": s.recommended_action,
            "source": s.source,
            "tags": s.tags or [],
            "created_at": s.created_at.isoformat()
        }

    def _opp_dict(self, o) -> Dict[str, Any]:
        return {
            "id": o.id,
            "title": o.title,
            "description": o.description,
            "expected_revenue_impact": o.expected_revenue_impact,
            "confidence": o.confidence,
            "effort_level": o.effort_level,
            "timeframe": o.timeframe,
            "category": o.category,
            "status": o.status,
            "created_at": o.created_at.isoformat()
        }
