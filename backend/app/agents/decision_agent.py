"""
Decision Intelligence Agent
===========================
Helps leaders make decisions. Evaluates scenarios, calculates recommendations,
and adapts dynamically using a feedback reinforcement learning loop.
"""
import json
import httpx
import re
from typing import Dict, Any, List
from sqlalchemy.orm import Session
from ..models import OrganizationalDecision, OrganizationalRisk, Task, RecommendationFeedback
from ..config import settings

class DecisionAgent:
    def __init__(self):
        self.ollama_url = f"{settings.OLLAMA_BASE_URL}/api/generate"

    def _get_feedback_multiplier(self, db: Session) -> float:
        """
        Calculates the dynamic confidence adjustment multiplier based on historical user feedback.
        Each accepted recommendation increases credibility, while rejections reduce it.
        """
        feedbacks = db.query(RecommendationFeedback).all()
        if not feedbacks:
            return 1.0
            
        accepted_count = sum(1 for f in feedbacks if f.feedback == "accepted")
        rejected_count = sum(1 for f in feedbacks if f.feedback == "rejected")
        
        # Adjust weight multiplier: +2% for accepted, -5% for rejected
        net_adjustment = (accepted_count * 0.02) - (rejected_count * 0.05)
        multiplier = 1.0 + net_adjustment
        return max(0.4, min(multiplier, 1.2)) # Bounds between 40% and 120%

    async def generate_recommendation(self, question: str, db: Session) -> Dict[str, Any]:
        """
        Generates a structured recommendation following the AI Recommendation Framework:
        - Recommendation
        - Confidence (0-100%)
        - Evidence
        - Alternative Options
        - Risk Level (Low/Medium/High/Critical)
        - Expected Impact
        """
        # Gather context
        active_risks = db.query(OrganizationalRisk).filter(OrganizationalRisk.status == "Active").all()
        active_tasks_count = db.query(Task).filter(Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"])).count()
        
        risks_summary = "\n".join([f"- {r.title} (Risk Score: {r.score}, Level: {r.level})" for r in active_risks])
        context_str = f"Active Risks:\n{risks_summary}\nActive Task Load: {active_tasks_count} tasks in progress."

        # Base default rule-based recommendations
        q_lower = question.lower()
        
        recommendation = "Maintain current project roadmap scheduling."
        confidence = 75
        evidence = f"Current active team load is stable at {active_tasks_count} tasks. No critical bottlenecks blocking progress."
        alternatives = ["Fast-track launch by skipping non-critical security regression tests.", "Delay release by 2 weeks to accommodate additional user trials."]
        risk_level = "Medium"
        expected_impact = "Ensures project delivery targets are met without risking developer burnout."

        if "headcount" in q_lower or "hire" in q_lower or "engineering headcount" in q_lower:
            recommendation = "Increase Engineering headcount by 3 senior developers for Team Alpha."
            confidence = 85
            evidence = f"Team Alpha is heavily overloaded with tasks. Current active task count is {active_tasks_count}. Meeting latency is causing delivery slowdowns."
            alternatives = [
                "Reallocate 2 developers from secondary projects (e.g. Project Beta) to Team Alpha.",
                "Outsource backend engineering tasks to external contractors."
            ]
            risk_level = "Low"
            expected_impact = "Reduces task completion times by 25% and stabilizes the sprint backlog."
            
        elif "launch" in q_lower or "product x" in q_lower:
            recommendation = "Delay Product X launch by 3 weeks."
            confidence = 88
            evidence = "Testing backlog is currently overloaded (12 open issues), resource shortages detected in QA, and two critical defects remain unresolved."
            alternatives = [
                "Launch on-time next month with limited features and a hotfix roadmap.",
                "Deploy launch in a beta-phase rollout exclusively to 10% of customers."
            ]
            risk_level = "High"
            expected_impact = "Allows team to resolve all high-severity bugs, ensuring a 99% crash-free rate at release."
            
        elif "risk" in q_lower or "bottleneck" in q_lower:
            recommendation = "Establish a bi-weekly cross-functional sync meeting between Product and Engineering."
            confidence = 70
            evidence = "Audit logs highlight a communication gap where 4 task dependencies were blocked for over 72 hours due to lack of immediate confirmation."
            alternatives = [
                "Automate task blocking notifications in Slack.",
                "Appoint a dedicated technical project manager to coordinate dependencies."
            ]
            risk_level = "Medium"
            expected_impact = "Lowers decision latency and improves task handoff efficiency."
            
        elif "burnout" in q_lower or "overload" in q_lower or "team" in q_lower:
            recommendation = "Reallocate 15% of open tasks from Alpha to Team Beta."
            confidence = 80
            evidence = f"Team Alpha task count ({active_tasks_count}) is near critical threshold. Active risks list highlights high burnout levels."
            alternatives = [
                "Extend current sprint deadlines by 1 week.",
                "Deprioritize lower priority backlog items for this quarter."
            ]
            risk_level = "Medium"
            expected_impact = "Balances developer workload, lowering burnout risk and preserving code quality."

        # If LLM is available, generate dynamic recommendation
        if not settings.USE_MOCK_LLM:
            try:
                prompt = f"""
                You are the Decision Intelligence Agent. Analyze the question and context, then formulate a decision recommendation.
                
                Question: "{question}"
                Context:
                {context_str}
                
                Respond ONLY with a JSON object. No Markdown code blocks. Format:
                {{
                    "recommendation": "Detailed recommendation action",
                    "confidence": 85,
                    "evidence": "Evidential data supporting this recommendation",
                    "alternative_options": ["Option 1", "Option 2"],
                    "risk_level": "Low" | "Medium" | "High" | "Critical",
                    "expected_impact": "Expected outcome and benefits"
                }}
                """
                async with httpx.AsyncClient(timeout=10.0) as client:
                    response = await client.post(
                        self.ollama_url,
                        json={
                            "model": settings.OLLAMA_MODEL,
                            "prompt": prompt,
                            "stream": False,
                            "format": "json"
                        }
                    )
                    if response.status_code == 200:
                        data = response.json()
                        res_json = json.loads(data["response"])
                        recommendation = res_json.get("recommendation", recommendation)
                        confidence = res_json.get("confidence", confidence)
                        evidence = res_json.get("evidence", evidence)
                        alternatives = res_json.get("alternative_options", alternatives)
                        risk_level = res_json.get("risk_level", risk_level)
                        expected_impact = res_json.get("expected_impact", expected_impact)
            except Exception as e:
                print(f"Ollama recommendation failed: {e}. Using rule-based engine.")

        # Adjust confidence via user feedback learning loop multiplier
        multiplier = self._get_feedback_multiplier(db)
        adjusted_confidence = int(confidence * multiplier)
        adjusted_confidence = max(5, min(adjusted_confidence, 99)) # Bounds between 5% and 99%

        # Save to database decisions table
        db_decision = OrganizationalDecision(
            title=f"Strategic Choice: {question[:50]}...",
            description=f"Question asked: '{question}'.\nRecommendation: {recommendation}",
            category="Strategic" if "headcount" in q_lower or "launch" in q_lower else "Operational",
            status="Proposed",
            approved_by="System Analysis",
            impact=expected_impact,
            alternatives=alternatives,
            confidence_score=adjusted_confidence,
        )
        db.add(db_decision)
        db.commit()
        db.refresh(db_decision)

        return {
            "id": db_decision.id,
            "recommendation": recommendation,
            "confidence": adjusted_confidence,
            "evidence": evidence,
            "alternative_options": alternatives,
            "risk_level": risk_level,
            "expected_impact": expected_impact
        }

    def submit_feedback(self, db: Session, rec_text: str, context: str, score: float, feedback: str) -> Dict[str, Any]:
        """Records feedback to feedback loop. Adjusts weight of future decisions."""
        weight_change = 0.02 if feedback == "accepted" else -0.05
        
        feedback_entry = RecommendationFeedback(
            recommendation_text=rec_text,
            context_query=context,
            confidence_score=score,
            feedback=feedback,
            weight_adjustment=weight_change
        )
        db.add(feedback_entry)
        db.commit()
        db.refresh(feedback_entry)

        return {
            "status": "success",
            "message": f"Feedback registered. Learning loop adjusted future confidence weights by {weight_change:+.2f}.",
            "feedback_id": feedback_entry.id
        }
