import json
import httpx
from typing import List, Dict, Any
from ..config import settings

class PlanningEngine:
    def __init__(self):
        self.ollama_url = f"{settings.OLLAMA_BASE_URL}/api/generate"
    
    async def generate_plan(self, text: str, intent_type: str, user_preferences: dict = None) -> Dict[str, Any]:
        """
        Decomposes a request into structured execution plans.
        """
        # If mock is enabled or Ollama is not accessible, use rule-based decomposition
        if settings.USE_MOCK_LLM:
            return self._generate_mock_plan(text, intent_type, user_preferences)
            
        try:
            prompt = self._build_planning_prompt(text, intent_type, user_preferences)
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.post(
                    self.ollama_url,
                    json={
                        "model": "qwen2.5" if "qwen" in settings.OLLAMA_MODEL.lower() else settings.OLLAMA_MODEL,
                        "prompt": prompt,
                        "stream": False,
                        "format": "json"
                    }
                )
                if response.status_code == 200:
                    data = response.json()
                    plan_data = json.loads(data["response"])
                    return plan_data
        except Exception as e:
            print(f"Error querying Ollama planning: {e}. Falling back to rule-based planner.")
            
        return self._generate_mock_plan(text, intent_type, user_preferences)

    def _build_planning_prompt(self, text: str, intent_type: str, preferences: dict) -> str:
        return f"""
        You are the Planning Engine of Nexus AI. Your job is to decompose the following user request into a JSON structure representing an execution plan.
        
        Request: "{text}"
        Intent Class: "{intent_type}"
        User Preferences: {json.dumps(preferences or {})}
        
        Available Agents for steps:
        - Chief of Staff Agent
        - Meeting Agent
        - Calendar Agent
        - Email Agent
        - Analytics Agent
        - Decision Intelligence Agent
        
        Respond ONLY with a JSON object. No Markdown code blocks. Format:
        {{
            "title": "Title of the Execution Plan",
            "steps": [
                {{
                    "id": 1,
                    "description": "Step detail description",
                    "status": "pending",
                    "agent": "Name of Agent"
                }}
            ]
        }}
        """

    def _generate_mock_plan(self, text: str, intent_type: str, preferences: dict = None) -> Dict[str, Any]:
        text_lower = text.lower()
        preferences = preferences or {}
        preferred_time = preferences.get("meeting_time", "9:00 AM - 5:00 PM")
        
        if intent_type == "schedule_meeting":
            # Extract possible attendees from text
            attendees = "engineering team"
            if "leadership" in text_lower:
                attendees = "leadership team"
            elif "product" in text_lower:
                attendees = "product team"
            elif "marketing" in text_lower:
                attendees = "marketing team"
                
            return {
                "title": f"Scheduling meeting with {attendees}",
                "steps": [
                    {
                        "id": 1,
                        "description": f"Gather availability of {attendees} (preferred range: {preferred_time})",
                        "status": "completed",
                        "agent": "Calendar Agent"
                    },
                    {
                        "id": 2,
                        "description": f"Identify conflict-free slots and draft meeting agenda details",
                        "status": "in_progress",
                        "agent": "Meeting Agent"
                    },
                    {
                        "id": 3,
                        "description": "Reserve slot and send calendar invites with agenda details",
                        "status": "pending",
                        "agent": "Calendar Agent"
                    },
                    {
                        "id": 4,
                        "description": "Draft and dispatch confirmation email summary to all stakeholders",
                        "status": "pending",
                        "agent": "Email Agent"
                    }
                ]
            }
            
        elif intent_type == "status_report":
            report_type = "Project Status"
            if "weekly" in text_lower:
                report_type = "Weekly Project Status"
            elif "quarterly" in text_lower:
                report_type = "Quarterly Business Review"
            elif "product" in text_lower:
                report_type = "Product Review"
                
            return {
                "title": f"Generate {report_type} Report",
                "steps": [
                    {
                        "id": 1,
                        "description": "Collect recent performance metrics and target KPIs from core databases",
                        "status": "completed",
                        "agent": "Analytics Agent"
                    },
                    {
                        "id": 2,
                        "description": "Decompose team progress, analyze trend trajectories and isolate key bottle-necks",
                        "status": "completed",
                        "agent": "Analytics Agent"
                    },
                    {
                        "id": 3,
                        "description": "Assess operational risks, budget variances, and formulate mitigation plans",
                        "status": "in_progress",
                        "agent": "Decision Intelligence Agent"
                    },
                    {
                        "id": 4,
                        "description": "Consolidate analysis into an executive summary and draft briefing doc",
                        "status": "pending",
                        "agent": "Chief of Staff Agent"
                    },
                    {
                        "id": 5,
                        "description": "Draft distribution email or update status on dashboard systems",
                        "status": "pending",
                        "agent": "Email Agent"
                    }
                ]
            }
            
        elif intent_type == "risk_analysis":
            return {
                "title": "Perform Team Progress Risk Assessment",
                "steps": [
                    {
                        "id": 1,
                        "description": "Analyze team ticket velocity and schedule variance from tracking systems",
                        "status": "completed",
                        "agent": "Analytics Agent"
                    },
                    {
                        "id": 2,
                        "description": "Identify resource bottlenecks, dependency blockers, and schedule slippage risks",
                        "status": "in_progress",
                        "agent": "Decision Intelligence Agent"
                    },
                    {
                        "id": 3,
                        "description": "Formulate actionable risk mitigation plans and prioritization adjustments",
                        "status": "pending",
                        "agent": "Decision Intelligence Agent"
                    },
                    {
                        "id": 4,
                        "description": "Draft briefing email to leadership outlining alert items and solutions",
                        "status": "pending",
                        "agent": "Email Agent"
                    }
                ]
            }
            
        elif intent_type == "create_tasks":
            team = "engineering team"
            if "marketing" in text_lower:
                team = "marketing team"
            elif "design" in text_lower:
                team = "design team"
                
            return {
                "title": f"Create Tasks for {team.capitalize()} & Notify",
                "steps": [
                    {
                        "id": 1,
                        "description": f"Translate high-level commands into individual task tickets for {team}",
                        "status": "completed",
                        "agent": "Chief of Staff Agent"
                    },
                    {
                        "id": 2,
                        "description": "Populate details, set priority levels, and assign to respective systems",
                        "status": "in_progress",
                        "agent": "Chief of Staff Agent"
                    },
                    {
                        "id": 3,
                        "description": f"Draft notifications summarizing newly assigned workloads for stakeholders",
                        "status": "pending",
                        "agent": "Email Agent"
                    }
                ]
            }
            
        elif intent_type == "send_email":
            # Extract recipient info for display
            import re
            emails = re.findall(r"[\w\.-]+@[\w\.-]+\.\w+", text)
            recipient_display = emails[0] if emails else "recipient"
            return {
                "title": f"Send Email to {recipient_display}",
                "steps": [
                    {
                        "id": 1,
                        "description": f"Compose professional email content based on request context",
                        "status": "pending",
                        "agent": "Email Agent"
                    },
                    {
                        "id": 2,
                        "description": f"Dispatch email to {recipient_display} via Gmail",
                        "status": "pending",
                        "agent": "Email Agent"
                    }
                ]
            }

        else: # general or conversational
            return {
                "title": "General Context Processing",
                "steps": [
                    {
                        "id": 1,
                        "description": "Extract semantic goals from input request",
                        "status": "completed",
                        "agent": "Chief of Staff Agent"
                    },
                    {
                        "id": 2,
                        "description": "Query organizational memory layer for historical context",
                        "status": "completed",
                        "agent": "Chief of Staff Agent"
                    },
                    {
                        "id": 3,
                        "description": "Generate comprehensive response aligned with preferences",
                        "status": "in_progress",
                        "agent": "Chief of Staff Agent"
                    }
                ]
            }
