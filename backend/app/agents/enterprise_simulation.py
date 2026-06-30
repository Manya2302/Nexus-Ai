"""
Enterprise Simulation Agent — Phase 5 Enhanced (Phase 5)
===========================================================
Expands Phase 4 Digital Twin to simulate strategic-level changes:
acquisitions, market expansion, budget cuts, hiring initiatives,
product launches, and technology investments.
"""
import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import SimulationRun


STRATEGIC_SCENARIOS = {
    "hire": {
        "keywords": ["hire", "engineer", "headcount", "recruit", "staff"],
        "template": lambda n: {
            "cost_increase": f"${n * 95}K/year",
            "delivery_speed": f"+{min(n * 6, 35)}%",
            "time_to_impact": "3-4 months",
            "risk_level": "Low",
            "roi": f"{min(1.8 + n * 0.15, 3.2):.1f}x",
            "project_delay_reduction": f"-{min(n * 4, 25)} days avg",
            "burnout_reduction": f"-{min(n * 8, 40)}%"
        }
    },
    "budget_cut": {
        "keywords": ["cut", "reduce budget", "save", "layoff", "downsize"],
        "template": lambda pct: {
            "cost_saved": f"${pct * 18}K/quarter",
            "delivery_speed": f"-{pct * 3}%",
            "risk_level": "High" if pct > 15 else "Medium",
            "roi": f"{max(0.8, 1.4 - pct * 0.02):.1f}x",
            "project_delay_increase": f"+{pct * 2} days avg",
            "morale_impact": "Significant" if pct > 20 else "Moderate"
        }
    },
    "market_expansion": {
        "keywords": ["expand", "market", "region", "international", "new market"],
        "template": lambda: {
            "revenue_potential": "+14-22% ARR",
            "investment_required": "$120K-$200K",
            "time_to_revenue": "9-12 months",
            "risk_level": "Medium",
            "roi": "2.1x",
            "success_probability": "71%",
            "headcount_needed": "+4 sales/marketing"
        }
    },
    "acquisition": {
        "keywords": ["acquire", "acquisition", "buy", "merger", "m&a"],
        "template": lambda: {
            "cost": "$2M - $8M depending on target",
            "time_to_impact": "6-18 months",
            "delivery_speed": "+23%",
            "risk_level": "High",
            "roi": "2.3x over 3 years",
            "integration_complexity": "High",
            "tam_increase": "+35%"
        }
    },
    "ai_investment": {
        "keywords": ["ai", "ml", "model", "llm", "invest in ai", "infrastructure"],
        "template": lambda: {
            "cost_increase": "$180K-$240K",
            "throughput_gain": "+28%",
            "delivery_speed": "+17%",
            "risk_level": "Low",
            "roi": "2.8x",
            "time_to_roi": "8 months",
            "competitive_advantage": "Significant"
        }
    },
    "product_launch": {
        "keywords": ["launch", "product", "release", "ship"],
        "template": lambda: {
            "revenue_potential": "$800K - $2.4M ARR",
            "time_to_market": "3-6 months",
            "risk_level": "Medium",
            "roi": "3.1x",
            "market_share_gain": "+4-8%",
            "customer_acquisition": "800-2400 new accounts",
            "churn_risk": "Low if quality gates met"
        }
    },
}


class EnterpriseSimulationAgent:
    """Phase 5 Enterprise Simulation Agent — strategic scenario simulation."""

    def simulate_strategic_scenario(self, scenario: str, db: Session) -> Dict[str, Any]:
        q = scenario.lower()
        matched = None
        matched_key = None

        for key, config in STRATEGIC_SCENARIOS.items():
            if any(kw in q for kw in config["keywords"]):
                matched = config
                matched_key = key
                break

        if not matched:
            # Generic strategic simulation
            result_data = {
                "scenario_type": "general",
                "risk_level": "Medium",
                "estimated_impact": "Moderate operational and financial impact expected.",
                "confidence": 65,
                "recommended_next_step": "Request detailed feasibility analysis from strategic team.",
                "approval_required": "Executive"
            }
            impact_desc = "General strategic scenario analyzed. Recommend detailed planning session."
            mitigation = "Engage stakeholders for detailed scoping before committing resources."
            revenue_impact = "To be determined"
        else:
            # Extract numbers from scenario for parameterized templates
            import re
            numbers = re.findall(r'\d+', scenario)
            n = int(numbers[0]) if numbers else 5
            pct = int(numbers[0]) if numbers else 20

            if matched_key == "hire":
                result_data = matched["template"](n)
                impact_desc = f"Hiring {n} engineer(s) would increase delivery speed by {result_data['delivery_speed']} at {result_data['cost_increase']} additional cost."
            elif matched_key == "budget_cut":
                result_data = matched["template"](pct)
                impact_desc = f"A {pct}% budget reduction saves {result_data['cost_saved']} but reduces delivery speed by {result_data['delivery_speed']}."
            elif matched_key in ("market_expansion", "acquisition", "ai_investment", "product_launch"):
                result_data = matched["template"]()
                impact_desc = f"Strategic {matched_key.replace('_', ' ')} simulation: High potential with {result_data.get('roi','2.0x')} projected ROI."
            else:
                result_data = {}
                impact_desc = "Scenario processed."

            mitigation = self._build_mitigation(matched_key, result_data)
            revenue_impact = result_data.get("revenue_potential") or result_data.get("cost_increase") or "Variable"

        # Persist simulation run
        sim = SimulationRun(
            scenario=scenario,
            scenario_type=matched_key or "general",
            results=result_data,
            risk_level=result_data.get("risk_level", "Medium"),
            project_delay_days=0,
            revenue_impact=revenue_impact,
            affected_teams=3,
            affected_projects=["Project Phoenix", "Core Platform", "Product X"],
            impact_description=impact_desc,
            recommended_mitigation=mitigation,
            created_at=datetime.datetime.utcnow()
        )
        db.add(sim)
        db.commit()
        db.refresh(sim)

        return {
            "id": sim.id,
            "scenario": scenario,
            "scenario_type": matched_key or "general",
            "results": result_data,
            "risk_level": result_data.get("risk_level", "Medium"),
            "revenue_impact": revenue_impact,
            "affected_teams": 3,
            "affected_projects": ["Project Phoenix", "Core Platform", "Product X"],
            "impact_description": impact_desc,
            "recommended_mitigation": mitigation,
            "approval_required": self._approval_level(result_data.get("risk_level","Medium")),
            "simulated_at": sim.created_at.isoformat()
        }

    def _build_mitigation(self, scenario_type: str, data: dict) -> str:
        mitigations = {
            "hire": "Start with contract engineers for first 90 days to validate fit before converting to FTE.",
            "budget_cut": "Prioritize cuts in non-critical vendor contracts before touching engineering headcount.",
            "market_expansion": "Pilot expansion in 1 region with a small team before committing full investment.",
            "acquisition": "Conduct 90-day due diligence. Prioritize cultural and technical integration planning.",
            "ai_investment": "Start with a focused AI infrastructure proof-of-concept over 60 days.",
            "product_launch": "Implement staged rollout: internal → beta customers → general availability.",
        }
        return mitigations.get(scenario_type, "Consult strategic planning team before proceeding.")

    def _approval_level(self, risk: str) -> str:
        return {"Low": "Manager", "Medium": "Executive", "High": "Board", "Critical": "Board"}.get(risk, "Executive")

    def get_simulation_history(self, db: Session) -> List[Dict[str, Any]]:
        runs = db.query(SimulationRun).order_by(SimulationRun.created_at.desc()).limit(10).all()
        return [
            {
                "id": r.id,
                "scenario": r.scenario,
                "scenario_type": r.scenario_type,
                "risk_level": r.risk_level,
                "revenue_impact": r.revenue_impact,
                "impact_description": r.impact_description,
                "recommended_mitigation": r.recommended_mitigation,
                "simulated_at": r.created_at.isoformat()
            }
            for r in runs
        ]
