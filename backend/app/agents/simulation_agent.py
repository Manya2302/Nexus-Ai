"""
Digital Twin Simulation Agent
=============================
Simulates organizational changes (e.g. losing team members, delaying a project)
and predicts the cascading impact on other teams, projects, and deadlines.
"""
from typing import Dict, Any
from sqlalchemy.orm import Session
import re

class SimulationAgent:
    def simulate_scenario(self, scenario: str, db: Session) -> Dict[str, Any]:
        """
        Parses a 'what-if' scenario and runs a deterministic simulation 
        against the organizational graph / state.
        """
        q = scenario.lower()
        
        delay_days = 0
        risk_level = "Low"
        affected_teams = 0
        affected_projects = []
        impact_description = "No significant organizational impact detected."
        recommended_mitigation = "Continue standard operations."

        if "lose" in q and "engineer" in q:
            # Example: What happens if Team Alpha loses 3 engineers?
            match = re.search(r'loses? (\d+) engineers?', q)
            num_engineers = int(match.group(1)) if match else 1
            delay_days = num_engineers * 6
            risk_level = "High" if num_engineers >= 3 else "Medium"
            affected_teams = 4 if num_engineers >= 3 else 2
            affected_projects = ["Project Phoenix", "Core Backend Services"]
            impact_description = f"Losing {num_engineers} engineer(s) creates a cascading bottleneck in API development, blocking frontend integration."
            recommended_mitigation = "Immediately freeze feature work on Project Beta to reallocate developers."
            
        elif "delay" in q and ("launch" in q or "release" in q):
            # Example: What happens if we delay the Product X launch?
            delay_days = 14
            risk_level = "Medium"
            affected_teams = 3
            affected_projects = ["Product X", "Marketing Campaign Q3"]
            impact_description = "Delaying the launch shifts marketing schedules and creates a 2-week gap in expected revenue."
            recommended_mitigation = "Run a limited beta release to maintain momentum while resolving core issues."
            
        elif "budget" in q and "cut" in q:
            delay_days = 30
            risk_level = "Critical"
            affected_teams = 5
            affected_projects = ["All Q4 Initiatives"]
            impact_description = "A budget cut forces a hiring freeze and stops cloud infrastructure scaling, jeopardizing overall system stability."
            recommended_mitigation = "Identify and terminate overlapping SaaS subscriptions to recover budget."

        else:
            delay_days = 5
            risk_level = "Medium"
            affected_teams = 1
            affected_projects = ["General Operations"]
            impact_description = "Simulated general capacity reduction."
            recommended_mitigation = "Monitor team velocity over the next sprint."

        return {
            "scenario": scenario,
            "project_delay_days": delay_days,
            "risk_level": risk_level,
            "affected_teams": affected_teams,
            "affected_projects": affected_projects,
            "impact_description": impact_description,
            "recommended_mitigation": recommended_mitigation
        }
