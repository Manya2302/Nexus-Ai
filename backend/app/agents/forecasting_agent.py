"""
Organizational Forecasting Agent (Phase 4)
==========================================
Predicts future business states: project completion dates, resource shortages,
budget overruns, operational bottlenecks, and delivery probabilities.
"""
import datetime
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import Task, ProjectInsight, OrganizationalRisk, ForecastResult


class ForecastingAgent:
    """Phase 4 Organizational Forecasting Agent — Predictive Business Intelligence."""

    def forecast_project_outcomes(self, db: Session) -> Dict[str, Any]:
        """
        Forecasts delivery risks and delay probabilities for all tracked projects.
        Uses velocity, risk score, and task backlog as signal inputs.
        """
        projects = db.query(ProjectInsight).all()
        tasks = db.query(Task).filter(Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"])).all()
        risks = db.query(OrganizationalRisk).filter(OrganizationalRisk.status == "Active").all()

        task_count = len(tasks)
        risk_count = len(risks)
        forecasts = []

        for project in projects:
            # Calculate delay probability using velocity, risk score, and backlog pressure
            base_prob = max(0, min(100, int(
                (1 - project.velocity) * 60 +          # Low velocity = higher delay risk
                (project.risk_score / 100) * 30 +      # High risk score = higher delay
                (task_count / 120) * 20                # Backlog pressure
            )))

            delayed_days = 0
            root_causes = []
            mitigation = ""

            if project.delayed_milestones:
                for ms in project.delayed_milestones:
                    delayed_days += ms.get("days_delayed", 0)
                    reason = ms.get("reason", "Unknown")
                    if reason not in root_causes:
                        root_causes.append(reason)

            if not root_causes:
                if base_prob > 60:
                    root_causes = ["Resource Deficit", "Testing Bottleneck"]
                elif base_prob > 35:
                    root_causes = ["Task Overload", "Communication Gap"]
                else:
                    root_causes = ["Minor scheduling drift"]

            if base_prob > 70:
                mitigation = "Immediately allocate 2 additional engineers. Escalate to executive review."
                expected_delay = max(delayed_days, 12) + int(base_prob / 10)
            elif base_prob > 40:
                mitigation = "Schedule cross-functional sync. Identify and unblock top 3 blocked tasks."
                expected_delay = max(delayed_days, 5) + int(base_prob / 15)
            else:
                mitigation = "Monitor weekly velocity. No immediate action required."
                expected_delay = delayed_days

            # Completion date estimate
            estimated_completion = datetime.date.today() + datetime.timedelta(days=90 + expected_delay)

            forecasts.append({
                "project_name": project.project_name,
                "current_status": project.status,
                "velocity": project.velocity,
                "delay_probability": base_prob,
                "expected_delay_days": expected_delay,
                "estimated_completion": estimated_completion.isoformat(),
                "root_causes": root_causes,
                "mitigation": mitigation,
                "risk_score": project.risk_score
            })

        # Sort by delay probability descending
        forecasts.sort(key=lambda x: x["delay_probability"], reverse=True)

        # Overall organizational forecast
        avg_delay_prob = int(sum(f["delay_probability"] for f in forecasts) / max(len(forecasts), 1))
        resource_shortage_risk = "Critical" if task_count > 100 else "High" if task_count > 60 else "Medium" if task_count > 30 else "Low"

        # Next month prediction narrative
        next_month_prediction = self._generate_next_month_narrative(
            forecasts, task_count, risk_count, resource_shortage_risk
        )

        # Persist forecast
        forecast_record = ForecastResult(
            forecast_type="project_outcomes",
            horizon_days=30,
            predictions=forecasts,
            overall_risk_level=resource_shortage_risk,
            summary=next_month_prediction,
            created_at=datetime.datetime.utcnow()
        )
        db.add(forecast_record)
        db.commit()
        db.refresh(forecast_record)

        return {
            "id": forecast_record.id,
            "project_forecasts": forecasts,
            "overall_delay_probability": avg_delay_prob,
            "resource_shortage_risk": resource_shortage_risk,
            "next_month_prediction": next_month_prediction,
            "total_projects_tracked": len(projects),
            "high_risk_projects": len([f for f in forecasts if f["delay_probability"] > 60]),
            "generated_at": datetime.datetime.utcnow().isoformat()
        }

    def _generate_next_month_narrative(
        self, forecasts: List, task_count: int, risk_count: int, shortage_risk: str
    ) -> str:
        high_risk = [f for f in forecasts if f["delay_probability"] > 60]
        if high_risk:
            top = high_risk[0]
            narrative = (
                f"Over the next 30 days, {top['project_name']} faces a {top['delay_probability']}% probability "
                f"of delay (estimated {top['expected_delay_days']} days). Root causes: {', '.join(top['root_causes'])}. "
                f"Resource shortage risk is classified as {shortage_risk} with {task_count} active tasks "
                f"and {risk_count} active organizational risks."
            )
        else:
            narrative = (
                f"Organizational forecast for next 30 days is stable. {len(forecasts)} projects tracked, "
                f"resource pressure is {shortage_risk}. Continue monitoring velocity and task backlog."
            )
        return narrative
