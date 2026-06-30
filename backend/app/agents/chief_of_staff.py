import json
import httpx
import re
import datetime
import asyncio
from typing import TypedDict, Dict, Any, List, Optional
from sqlalchemy.orm import Session
# pyrefly: ignore [missing-import]
from langgraph.graph import StateGraph, START, END

from ..config import settings
from ..models import Task, Plan, Conversation, User, UserPreference, ExecutionLog
from ..database import SessionLocal
from .planning_engine import PlanningEngine
from ..memory import retrieve_context, parse_and_save_preferences

# Define the State type for LangGraph
class AgentState(TypedDict):
    text: str
    user_id: int
    intent: Dict[str, Any]  # {"type": "schedule_meeting", "entities": {...}, "confidence": int, "routing_reason": str}
    plan: Optional[Dict[str, Any]]
    db_task_id: Optional[int]
    db_plan_id: Optional[int]
    response_text: str
    selected_agent: str
    is_duplicate: Optional[bool]
    context: Optional[Dict[str, Any]]

async def _parse_meeting_params_from_text(text: str) -> Dict[str, Any]:
    text_lower = text.lower()
    
    # 1. Base time: use current local/UTC time
    now = datetime.datetime.utcnow()
    year = now.year
    month = now.month
    day = now.day
    hour = now.hour
    minute = now.minute
    
    # 2. Extract emails/attendees
    emails = re.findall(r"[\w\.-]+@[\w\.-]+\.\w+", text)
    if not emails:
        emails = ["[parikhgaming@gmail.com]", "manyaparikh22@gmail.com"]

    # 3. Dynamic AI / Ollama date/time extraction if not mocked
    if not settings.USE_MOCK_LLM:
        try:
            prompt = f"""
            You are a calendar meeting parser. Parse the meeting details from the request: "{text}"
            Baseline context (current UTC time): {now.isoformat()}Z
            
            Respond strictly with a JSON object. Do not include markdown codeblocks or outer formatting. Format:
            {{
                "title": "Meeting Title",
                "start_time": "YYYY-MM-DDTHH:MM:SSZ",
                "end_time": "YYYY-MM-DDTHH:MM:SSZ",
                "timezone": "UTC",
                "attendees": ["email1@domain.com", "email2@domain.com"]
            }}
            """
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.post(
                    f"{settings.OLLAMA_BASE_URL}/api/generate",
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
                start_str = res_json.get("start_time")
                end_str = res_json.get("end_time")
                title_str = res_json.get("title")
                attendees_list = res_json.get("attendees", emails)
                
                if start_str and end_str:
                    return {
                        "title": title_str or "Scheduled Meeting",
                        "description": f"Scheduled dynamically via Ollama. Original: '{text}'",
                        "start_time": start_str,
                        "end_time": end_str,
                        "timezone": "UTC",
                        "attendees": attendees_list
                    }
        except Exception as e:
            print(f"Ollama date extraction failed: {e}. Falling back to rule-based parser.")

    # 4. Smart Local Rule-Based NLP Parser
    is_right_now = False
    for word in ["right now", "immediately", "asap", "now"]:
        if word in text_lower:
            is_right_now = True
            break
            
    if is_right_now:
        # Round start time to nearest 5 minutes
        minutes_to_add = 5 - (now.minute % 5)
        start_dt = now + datetime.timedelta(minutes=minutes_to_add)
        start_dt = start_dt.replace(second=0, microsecond=0)
    else:
        # Look for relative days
        if "tomorrow" in text_lower:
            target_date = now + datetime.timedelta(days=1)
            year, month, day = target_date.year, target_date.month, target_date.day
        elif "today" in text_lower:
            year, month, day = now.year, now.month, now.day
        else:
            # Parse month
            months_map = {
                "jan": 1, "january": 1,
                "feb": 2, "february": 2,
                "mar": 3, "march": 3,
                "apr": 4, "april": 4,
                "may": 5,
                "jun": 6, "june": 6, "hune": 6,
                "jul": 7, "july": 7,
                "aug": 8, "august": 8,
                "sep": 9, "september": 9,
                "oct": 10, "october": 10,
                "nov": 11, "november": 11,
                "dec": 12, "december": 12
            }
            found_month = False
            for m_name, m_val in months_map.items():
                if f" {m_name}" in f" {text_lower}":
                    month = m_val
                    found_month = True
                    break
            
            # Parse day number
            day_match = re.search(r'\b(\d{1,2})(?:st|nd|rd|th)?\b', text_lower)
            if day_match:
                day = int(day_match.group(1))
            
            # Parse year if present, otherwise default to current year
            year_match = re.search(r'\b(202\d|203\d)\b', text_lower)
            if year_match:
                year = int(year_match.group(1))
            elif found_month and (month < now.month or (month == now.month and day < now.day)):
                # If date is in past month of this year, default to next year
                year = now.year + 1

        # Parse hour/minute
        time_match = re.search(r'\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b', text_lower)
        if time_match:
            h = int(time_match.group(1))
            m = int(time_match.group(2)) if time_match.group(2) else 0
            meridian = time_match.group(3)
            
            if meridian:
                meridian = meridian.lower()
                if meridian == "pm" and h < 12:
                    h += 12
                elif meridian == "am" and h == 12:
                    h = 0
            elif h < 8:
                h += 12
                
            hour = h
            minute = m
        else:
            if "tomorrow" in text_lower or "today" in text_lower:
                hour = (now.hour + 1) % 24
                minute = 0
            else:
                hour = 10
                minute = 0

        # Construct start datetime
        try:
            start_dt = datetime.datetime(year, month, day, hour, minute)
        except ValueError:
            start_dt = now + datetime.timedelta(hours=1)

    end_dt = start_dt + datetime.timedelta(hours=1)
    
    # 5. Extract Title
    title = "Scheduled Meeting"
    if "product" in text_lower:
        title = "Product Review Meeting"
    elif "leadership" in text_lower:
        title = "Leadership Meeting"
    elif "engineering" in text_lower:
        title = "Engineering Scrum"
    elif "sync" in text_lower:
        title = "Project Sync Meeting"
    elif "interview" in text_lower:
        title = "Candidate Interview"
    elif "design" in text_lower:
        title = "Design Review"

    return {
        "title": title,
        "description": f"Scheduled dynamically via Nexus AI. Original request: '{text}'",
        "start_time": start_dt.isoformat() + "Z",
        "end_time": end_dt.isoformat() + "Z",
        "timezone": "UTC",
        "attendees": emails
    }

async def _parse_email_params_from_text(text: str) -> Dict[str, Any]:
    text_lower = text.lower()
    
    # 1. Extract email addresses using regex
    emails = re.findall(r"[\w\.-]+@[\w\.-]+\.\w+", text)
    if not emails:
        emails = ["admin@nexus.ai"]
        
    # 2. Extract the actual user message content
    content = ""
    match = re.search(r"\b(?:that|saying|about|content|message|body)\b\s+(.*)", text, re.IGNORECASE)
    if match:
        content = match.group(1).strip()
    else:
        # Fallback: remove the email addresses and routing keywords, and use the rest
        cleaned_text = text
        for email in emails:
            cleaned_text = cleaned_text.replace(email, "")
        cleaned_text = re.sub(r"\b(?:send|mail|email|to|subject|message|relates)\b", "", cleaned_text, flags=re.IGNORECASE)
        cleaned_text = cleaned_text.strip()
        if cleaned_text:
            content = cleaned_text
            
    if not content:
        content = "I wanted to reach out and send this update regarding our conversation."

    # 3. Formulate professional subject and content using LLM / local fallbacks
    subject = ""
    body = ""
    
    if not settings.USE_MOCK_LLM:
        try:
            prompt = f"""
            You are a professional email assistant. Draft an email based on the user's instructions: "{content}"
            
            Respond strictly with a JSON object. Do not include markdown codeblocks or outer formatting. Format:
            {{
                "subject": "Concise and professional subject line",
                "body": "<p>Professional HTML body. Do not include signatures or placeholders like [Name]. Use 'Nexus AI Assistant' as the signature.</p>"
            }}
            """
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.post(
                    f"{settings.OLLAMA_BASE_URL}/api/generate",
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
                subject = res_json.get("subject", "")
                body = res_json.get("body", "")
        except Exception as e:
            print(f"Ollama email content generation failed: {e}")

    # Smart local fallbacks if LLM fails or is using Mock LLM
    if not subject or not body:
        content_lower = content.lower()
        if "not coming" in content_lower or "absent" in content_lower or "unable to attend" in content_lower or "cancel" in content_lower:
            subject = "Absence Notification / Attendance Update"
            body = f"""<p>Dear Recipient,</p>
<p>I am writing to inform you that I will be unable to attend or make it today.</p>
<p><strong>Status Update:</strong> {content}</p>
<p>Please let me know if we need to reschedule our conversation or if there are any immediate updates I should share beforehand.</p>
<p>Best regards,<br/>Nexus AI – Assistant</p>"""
        elif "half day" in content_lower or "leave" in content_lower or "time off" in content_lower:
            subject = "Request for Time Off / Leave Update"
            body = f"""<p>Dear Manager,</p>
<p>I am writing to notify you that I need to take a half-day / leave of absence:</p>
<p><blockquote>"{content}"</blockquote></p>
<p>I will make sure my deliverables are handed over or completed before I step away. Please let me know if there are any issues.</p>
<p>Best regards,<br/>Nexus AI – Assistant</p>"""
        elif "proposal" in content_lower or "project" in content_lower or "pitch" in content_lower:
            subject = "Project Proposal & Status Overview"
            body = f"""<p>Hello,</p>
<p>I am pleased to share the following project proposal details with you:</p>
<p><strong>Proposal / Topic Summary:</strong> {content}</p>
<p>Please review the details and let me know your thoughts, feedback, or when you would be available for a brief walkthrough session.</p>
<p>Best regards,<br/>Nexus AI – Assistant</p>"""
        elif "meeting" in content_lower or "schedule" in content_lower or "calendar" in content_lower:
            subject = "Meeting Updates & Scheduling - Nexus AI"
            body = f"""<p>Dear Recipient,</p>
<p>I would like to update you regarding our upcoming schedule / meeting:</p>
<p><strong>Details:</strong> {content}</p>
<p>Please review and confirm if this matches your availability.</p>
<p>Best regards,<br/>Nexus AI – Assistant</p>"""
        elif "thank" in content_lower or "thanks" in content_lower:
            subject = "Thank You - Status Update"
            body = f"""<p>Hello,</p>
<p>I wanted to send a quick note to express my thanks:</p>
<p><blockquote>{content}</blockquote></p>
<p>Best regards,<br/>Nexus AI – Assistant</p>"""
        else:
            # Capitalize the topic/content for general subject lines
            subject_candidate = content.strip()[:60].capitalize()
            if not subject_candidate.endswith("..."):
                subject = f"Notification: {subject_candidate}"
            else:
                subject = subject_candidate
            body = f"""<p>Hello,</p>
<p>I am sharing this status update regarding the topic: <strong>"{content}"</strong>.</p>
<p>Please review the details and let me know if you have any questions or require additional information.</p>
<p>Best regards,<br/>Nexus AI – Assistant</p>"""

    return {
        "to": emails,
        "subject": subject,
        "body": body,
        "platform": "gmail"
    }


async def _execute_agent_action_for_plan(agent_name: str, step_description: str, user_request: str, db: Session) -> Dict[str, Any]:
    from ..agents.calendar_agent import execute_calendar_action
    from ..agents.meeting_agent import execute_meeting_action
    from ..agents.email_agent import execute_email_action
    
    agent_lower = agent_name.lower()
    
    if "calendar" in agent_lower:
        if "reserve" in step_description.lower() or "create" in step_description.lower() or "schedule" in step_description.lower() or "arrange" in step_description.lower():
            params = await _parse_meeting_params_from_text(user_request)
            res = await execute_calendar_action("create_event", params, db)
            res["action"] = "create_event"
            res["platform"] = "Google Calendar"
            return res
        else:
            # check availability
            params = {
                "time_min": datetime.datetime.utcnow().isoformat() + "Z",
                "time_max": (datetime.datetime.utcnow() + datetime.timedelta(days=7)).isoformat() + "Z"
            }
            res = await execute_calendar_action("check_availability", params, db)
            res["action"] = "check_availability"
            res["platform"] = "Google Calendar"
            return res
            
    elif "meeting" in agent_lower:
        params = await _parse_meeting_params_from_text(user_request)
        res = await execute_meeting_action("create_meeting", params, db)
        res["action"] = "create_meeting"
        res["platform"] = "Google Meet"
        return res
        
    elif "email" in agent_lower:
        params = await _parse_email_params_from_text(user_request)
        res = await execute_email_action("send_email", params, db)
        res["action"] = "send_email"
        res["platform"] = "Gmail"
        return res
        
    else:
        return {
            "status": "success",
            "is_simulation": True,
            "action": "execute",
            "platform": "Internal",
            "message": f"Step '{step_description}' executed by {agent_name} (simulated)."
        }

async def simulate_task_execution(task_id: int, user_id: int):
    """
    Executes real agent actions in a separate background coroutine if credentials
    are configured, falling back to simulated output where integrations aren't connected.
    """
    await asyncio.sleep(2.0) # Planning delay
    
    db = SessionLocal()
    try:
        task = db.query(Task).filter(Task.id == task_id).first()
        if not task:
            return
            
        # Transition to Assigned
        task.status = "Assigned"
        task.progress_percentage = 10
        task.updated_at = datetime.datetime.utcnow()
        
        log1 = ExecutionLog(
            task_id=task_id, 
            event_type="agent_selected", 
            message=f"Routed task to assigned agent '{task.assigned_agent}'. State changed from Planning to Assigned."
        )
        db.add(log1)
        db.commit()
        
        await asyncio.sleep(2.5)
        
        # Transition to Executing
        task.status = "Executing"
        task.progress_percentage = 20
        task.updated_at = datetime.datetime.utcnow()
        
        log2 = ExecutionLog(
            task_id=task_id, 
            event_type="execution_started", 
            message=f"Agent '{task.assigned_agent}' started execution simulation. State changed from Assigned to Executing."
        )
        db.add(log2)
        db.commit()
        
        # Fetch the plan
        plan = db.query(Plan).filter(Plan.task_id == task_id).first()
        if plan and plan.steps:
            steps = list(plan.steps)
            total_steps = len(steps)
            
            for index, step in enumerate(steps):
                # Step In Progress
                step["status"] = "in_progress"
                plan.steps = steps
                
                step_progress = int(20 + ((index) / total_steps) * 70)
                task.progress_percentage = step_progress
                task.updated_at = datetime.datetime.utcnow()
                
                log_step_start = ExecutionLog(
                    task_id=task_id,
                    event_type="step_updated",
                    message=f"Agent '{step.get('agent')}' started: {step.get('description')}"
                )
                db.add(log_step_start)
                db.commit()
                
                # RUN THE REAL/SIMULATED AGENT ACTION!
                agent_name = step.get('agent', '')
                step_desc = step.get('description', '')
                user_req = task.description or ""
                
                try:
                    result = await _execute_agent_action_for_plan(agent_name, step_desc, user_req, db)
                    step["status"] = "completed"
                    step["result"] = result
                    
                    # Create audit log
                    from ..models import IntegrationAuditLog
                    audit = IntegrationAuditLog(
                        task_id=task_id,
                        agent_name=agent_name,
                        action=result.get("action", "unknown"),
                        platform=result.get("platform", "unknown"),
                        status="success",
                        response_summary=result,
                        is_simulation=result.get("is_simulation", False),
                    )
                    db.add(audit)
                    db.commit()
                    
                    message_suffix = ""
                    if not result.get("is_simulation", False):
                        message_suffix = f" (Real Action executed: {result.get('message', '')})"
                    else:
                        message_suffix = f" ({result.get('message', '')})"
                    
                    log_step_end = ExecutionLog(
                        task_id=task_id,
                        event_type="step_updated",
                        message=f"Agent '{agent_name}' completed: {step_desc}{message_suffix}"
                    )
                except Exception as e:
                    step["status"] = "failed"
                    step["error"] = str(e)
                    log_step_end = ExecutionLog(
                        task_id=task_id,
                        event_type="step_updated",
                        message=f"Agent '{agent_name}' failed step: {step_desc}. Error: {e}"
                    )
                
                plan.steps = steps
                db.add(log_step_end)
                db.commit()
                
                await asyncio.sleep(1.0)
                
        # Final transition to Completed
        task.status = "Completed"
        task.progress_percentage = 100
        task.completed_at = datetime.datetime.utcnow()
        task.updated_at = datetime.datetime.utcnow()
        
        log_final = ExecutionLog(
            task_id=task_id,
            event_type="task_completed",
            message="All workflow steps completed successfully. Task completed."
        )
        db.add(log_final)
        db.commit()
        
    except Exception as e:
        print(f"ERROR: Exception in task simulator: {e}")
        db.rollback()
        # Set to Failed
        try:
            task = db.query(Task).filter(Task.id == task_id).first()
            if task:
                task.status = "Failed"
                task.progress_percentage = 100
                task.completed_at = datetime.datetime.utcnow()
                task.updated_at = datetime.datetime.utcnow()
                log_fail = ExecutionLog(
                    task_id=task_id,
                    event_type="task_failed",
                    message=f"Task execution failed due to error: {e}"
                )
                db.add(log_fail)
                db.commit()
        except Exception as ex:
            print(f"CRITICAL: Failed writing crash status: {ex}")
    finally:
        db.close()


class ChiefOfStaff:
    def __init__(self):
        self.planning_engine = PlanningEngine()
        self.ollama_url = f"{settings.OLLAMA_BASE_URL}/api/generate"
        self.workflow = self._build_graph()

    def _build_graph(self) -> StateGraph:
        """
        Builds the LangGraph state machine workflow.
        """
        builder = StateGraph(AgentState)
        
        # Add Nodes
        builder.add_node("intent_analyzer", self._node_analyze_intent)
        builder.add_node("planning_engine", self._node_generate_plan)
        builder.add_node("agent_router", self._node_route_agent)
        builder.add_node("response_generator", self._node_generate_response)
        
        # Define transitions
        builder.add_edge(START, "intent_analyzer")
        builder.add_edge("intent_analyzer", "planning_engine")
        builder.add_edge("planning_engine", "agent_router")
        builder.add_edge("agent_router", "response_generator")
        builder.add_edge("response_generator", END)
        
        return builder.compile()

    async def execute(self, text: str, user_id: int, db: Session) -> Dict[str, Any]:
        """
        Executes the Chief of Staff State Graph for a user request.
        """
        # Feature 1: Organizational Memory - Preference Parser check
        pref_updates = parse_and_save_preferences(db, user_id, text)
        if pref_updates:
            updates_str = ", ".join([f"{k.replace('_', ' ').capitalize()} set to '{v}'" for k, v in pref_updates.items()])
            response_text = f"I've updated your preferences in the organizational memory layer: {updates_str}."
            
            # Save conversations
            user_msg = Conversation(user_id=user_id, sender="user", text=text)
            agent_msg = Conversation(user_id=user_id, sender="agent", text=response_text)
            db.add(user_msg)
            db.add(agent_msg)
            db.commit()
            
            return {
                "text": response_text,
                "intent": {"type": "conversational", "entities": pref_updates, "confidence": 100, "routing_reason": "Preference configuration update."},
                "execution_plan": None,
                "task": None
            }

        # Retrieve Context layer details (preferences, conversational history, tasks)
        context = retrieve_context(db, user_id)
        
        initial_state: AgentState = {
            "text": text,
            "user_id": user_id,
            "intent": {},
            "plan": None,
            "db_task_id": None,
            "db_plan_id": None,
            "response_text": "",
            "selected_agent": "Chief of Staff Agent",
            "is_duplicate": False,
            "context": context
        }
        
        # Run state graph
        final_state = await self.workflow.ainvoke(initial_state)
        
        # Write final conversation records to DB
        user_msg = Conversation(user_id=user_id, sender="user", text=text)
        agent_msg = Conversation(user_id=user_id, sender="agent", text=final_state["response_text"])
        
        db.add(user_msg)
        db.add(agent_msg)
        db.commit()
        
        # Query created Task & Plan if any
        task_data = None
        plan_data = None
        
        if final_state.get("db_task_id"):
            task = db.query(Task).filter(Task.id == final_state["db_task_id"]).first()
            if task:
                task_data = {
                    "id": task.id,
                    "user_id": task.user_id,
                    "title": task.title,
                    "description": task.description,
                    "status": task.status,
                    "priority": task.priority,
                    "assigned_agent": task.assigned_agent,
                    "confidence_score": task.confidence_score,
                    "routing_reason": task.routing_reason,
                    "progress_percentage": task.progress_percentage,
                    "created_at": task.created_at,
                    "updated_at": task.updated_at,
                    "completed_at": task.completed_at,
                    "plans": []
                }
                
                if final_state.get("db_plan_id"):
                    plan = db.query(Plan).filter(Plan.id == final_state["db_plan_id"]).first()
                    if plan:
                        plan_data = {
                            "id": plan.id,
                            "task_id": plan.task_id,
                            "title": plan.title,
                            "steps": plan.steps,
                            "created_at": plan.created_at
                        }
                        task_data["plans"] = [plan_data]
        
        return {
            "text": final_state["response_text"],
            "intent": final_state["intent"],
            "execution_plan": plan_data,
            "task": task_data
        }

    # --- GRAPH NODES ---

    async def _node_analyze_intent(self, state: AgentState) -> Dict[str, Any]:
        """
        Analyzes user message to determine intent type, confidence, routing explanation, and entities.
        """
        text = state["text"]
        
        # Default rule-based analyzer values
        intent_type = "conversational"
        entities = {}
        confidence = 80
        routing_reason = "Routed to the central operational manager for conversational resolution."
        
        text_lower = text.lower()
        # Email intent — must be checked BEFORE meeting ("mail" vs "meeting")
        if any(k in text_lower for k in ["send mail", "send email", "send a mail", "send a email", "write mail", "write email", "draft mail", "draft email", "compose mail", "compose email", "email to", "mail to"]):
            intent_type = "send_email"
            entities["type"] = "email"
            confidence = 96
            routing_reason = "Explicit email/mail sending request. Routed directly to Email Agent."
            # Extract recipient email if present
            email_matches = re.findall(r"[\w\.-]+@[\w\.-]+\.\w+", text)
            if email_matches:
                entities["recipients"] = email_matches
        elif "schedule" in text_lower or "meeting" in text_lower or "invite" in text_lower or "calendar" in text_lower:
            intent_type = "schedule_meeting"
            entities["type"] = "meeting"
            confidence = 94
            routing_reason = "Explicit request containing scheduling/meeting keywords. Routed to Calendar Agent."
            if "engineering" in text_lower:
                entities["participants"] = ["engineering"]
            elif "leadership" in text_lower:
                entities["participants"] = ["leadership"]
            else:
                entities["participants"] = ["team"]
        elif "report" in text_lower or "status" in text_lower or "update" in text_lower or "progress" in text_lower:
            intent_type = "status_report"
            entities["type"] = "report"
            confidence = 91
            routing_reason = "Request involves generating reports, aggregating metrics, or tracking progress. Routed to Analytics Agent."
        elif "risk" in text_lower or "bottleneck" in text_lower or "blocker" in text_lower:
            intent_type = "risk_analysis"
            entities["type"] = "risk"
            confidence = 93
            routing_reason = "Request requires bottleneck analysis, scenario planning, or risk modeling. Routed to Decision Intelligence Agent."
        elif "create tasks" in text_lower or "create task" in text_lower or "assign" in text_lower or "delegate" in text_lower:
            intent_type = "create_tasks"
            entities["type"] = "task"
            confidence = 90
            routing_reason = "Request requires delegation and coordination of team tasks. Routed to Chief of Staff Agent."
            
        # If real LLM is active, query it for structured intent + confidence + reasoning
        if not settings.USE_MOCK_LLM:
            try:
                prompt = f"""
                You are the Intent Analyzer node of Nexus AI. Extract the intent category, entities, confidence score (0-100), and routing reason from the following user command.
                
                Command: "{text}"
                
                Respond ONLY with a JSON object. No Markdown code blocks. Format:
                {{
                    "intent_type": "schedule_meeting" | "status_report" | "risk_analysis" | "create_tasks" | "conversational",
                    "confidence": 94,
                    "routing_reason": "Reason for choosing this intent and routing agent",
                    "entities": {{}}
                }}
                """
                async with httpx.AsyncClient(timeout=5.0) as client:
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
                        intent_type = res_json.get("intent_type", intent_type)
                        entities = res_json.get("entities", entities)
                        confidence = res_json.get("confidence", confidence)
                        routing_reason = res_json.get("routing_reason", routing_reason)
            except Exception as e:
                print(f"Ollama intent query failed: {e}. Using rule-based fallback.")
                
        return {"intent": {
            "type": intent_type, 
            "entities": entities, 
            "confidence": confidence, 
            "routing_reason": routing_reason
        }}

    async def _node_generate_plan(self, state: AgentState) -> Dict[str, Any]:
        """
        Invokes PlanningEngine to build a task list if the intent is action-oriented.
        """
        intent = state["intent"]
        intent_type = intent["type"]
        text = state["text"]
        
        # Conversational commands don't need a plan
        if intent_type == "conversational":
            return {"plan": None}
            
        # Retrieve user preferences from context
        context = state.get("context", {})
        preferences = context.get("preferences", {})
        
        plan_data = await self.planning_engine.generate_plan(text, intent_type, preferences)
        return {"plan": plan_data}

    def _generate_fingerprint(self, text: str) -> str:
        # Standardize text for semantic duplicate checks
        cleaned = re.sub(r'[^\w\s]', '', text.lower())
        words = [w for w in cleaned.split() if w not in ['a', 'an', 'the', 'is', 'at', 'on', 'for', 'of', 'in', 'to', 'with', 'my', 'me', 'please']]
        return "-".join(sorted(list(set(words))))

    def _find_duplicate_task(self, db: Session, user_id: int, title: str, description: str) -> Optional[Task]:
        # Find incomplete, active tasks
        active_tasks = db.query(Task).filter(
            Task.user_id == user_id,
            Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"])
        ).all()
        
        new_fingerprint = self._generate_fingerprint(description)
        
        for task in active_tasks:
            # Match 1: Exact title match
            if task.title.lower().strip() == title.lower().strip():
                return task
            # Match 2: Fingerprint identity
            task_fingerprint = self._generate_fingerprint(task.description or task.title)
            if task_fingerprint == new_fingerprint and new_fingerprint != "":
                return task
            # Match 3: Simple Jaccard similarity word overlap
            words1 = set(re.findall(r'\w+', description.lower()))
            words2 = set(re.findall(r'\w+', (task.description or task.title).lower()))
            if words1 and words2:
                overlap = len(words1.intersection(words2)) / len(words1.union(words2))
                if overlap >= 0.75: # 75% similarity threshold
                    return task
        return None

    async def _node_route_agent(self, state: AgentState) -> Dict[str, Any]:
        """
        Routes execution to appropriate agent. Registers tasks/plans or redirects to duplicate task entries.
        """
        intent = state["intent"]
        intent_type = intent["type"]
        plan = state["plan"]
        user_id = state["user_id"]
        
        agent_mapping = {
            "schedule_meeting": "Calendar Agent",
            "send_email": "Email Agent",
            "status_report": "Analytics Agent",
            "risk_analysis": "Decision Intelligence Agent",
            "create_tasks": "Chief of Staff Agent",
            "conversational": "Chief of Staff Agent"
        }
        
        selected_agent = agent_mapping.get(intent_type, "Chief of Staff Agent")
        
        db_task_id = None
        db_plan_id = None
        is_duplicate = False
        
        db = SessionLocal()
        try:
            if plan:
                # Feature 3: Duplicate Task Detection Check
                existing_task = self._find_duplicate_task(db, user_id, plan["title"], state["text"])
                
                if existing_task:
                    # Duplicate found! Update existing task log
                    is_duplicate = True
                    db_task_id = existing_task.id
                    existing_plan = db.query(Plan).filter(Plan.task_id == existing_task.id).first()
                    db_plan_id = existing_plan.id if existing_plan else None
                    
                    # Update timestamps
                    existing_task.updated_at = datetime.datetime.utcnow()
                    
                    # Add execution log
                    dup_log = ExecutionLog(
                        task_id=existing_task.id,
                        event_type="intent_identified",
                        message=f"Duplicate request detected: '{state['text']}'. Re-routed request to existing active Task #{existing_task.id}."
                    )
                    db.add(dup_log)
                    db.commit()
                else:
                    # Create a Task in DB with status "Planning"
                    new_task = Task(
                        user_id=user_id,
                        title=plan["title"],
                        description=state["text"],
                        status="Planning",
                        priority="high" if "urgent" in state["text"].lower() or "asap" in state["text"].lower() else "medium",
                        assigned_agent=selected_agent,
                        confidence_score=intent.get("confidence", 100),
                        routing_reason=intent.get("routing_reason", "Routed based on intent analysis.")
                    )
                    db.add(new_task)
                    db.commit()
                    db.refresh(new_task)
                    db_task_id = new_task.id
                    
                    # Create a Plan in DB
                    new_plan = Plan(
                        task_id=new_task.id,
                        title=plan["title"],
                        steps=plan["steps"]
                    )
                    db.add(new_plan)
                    db.commit()
                    db.refresh(new_plan)
                    db_plan_id = new_plan.id
                    
                    # Feature 7: Write first execution logs
                    log_intent = ExecutionLog(
                        task_id=db_task_id,
                        event_type="intent_identified",
                        message=f"Intent Identified: '{intent_type}' with {intent.get('confidence')}% confidence."
                    )
                    log_plan = ExecutionLog(
                        task_id=db_task_id,
                        event_type="task_planned",
                        message=f"Task Planned: Execution workflow '{plan['title']}' formulated with {len(plan['steps'])} steps."
                    )
                    log_route = ExecutionLog(
                        task_id=db_task_id,
                        event_type="agent_selected",
                        message=f"Agent Selected: Routed to '{selected_agent}'. Reason: {intent.get('routing_reason')}"
                    )
                    db.add(log_intent)
                    db.add(log_plan)
                    db.add(log_route)
                    db.commit()
                    
                    # Feature 5: Trigger Agent Execution Background Simulator
                    asyncio.create_task(simulate_task_execution(db_task_id, user_id))
        except Exception as e:
            print(f"ERROR: Failed routing agent DB transaction: {e}")
            db.rollback()
        finally:
            db.close()
            
        return {
            "selected_agent": selected_agent,
            "db_task_id": db_task_id,
            "db_plan_id": db_plan_id,
            "is_duplicate": is_duplicate
        }

    async def _node_generate_response(self, state: AgentState) -> Dict[str, Any]:
        """
        Generates natural language response indicating what has been planned or addressed.
        """
        intent = state["intent"]
        intent_type = intent["type"]
        plan = state["plan"]
        selected_agent = state["selected_agent"]
        text = state["text"]
        is_duplicate = state.get("is_duplicate", False)
        db_task_id = state.get("db_task_id")
        
        response_text = ""
        
        if is_duplicate:
            response_text = f"I detected a duplicate request (Jaccard Match). Instead of creating a new entry, I've re-routed this command to the existing active task **(Task #{db_task_id})** and updated the timeline memory."
        elif intent_type == "schedule_meeting":
            response_text = f"I've initiated scheduling (Intent Confidence: **{intent.get('confidence')}%**). I routed this request to the **{selected_agent}** to resolve calendar availability based on your preferences. A new execution plan **'{plan['title']}'** (Task #{db_task_id}) is now running."
        elif intent_type == "send_email":
            recipients = intent.get("entities", {}).get("recipients", [])
            recipient_str = recipients[0] if recipients else "the specified recipient"
            response_text = f"Understood (Intent Confidence: **{intent.get('confidence')}%**). I've routed your request to the **{selected_agent}**. A professional email is being composed and dispatched to **{recipient_str}**. Execution plan **'{plan['title']}'** (Task #{db_task_id}) is running."
        elif intent_type == "status_report":
            response_text = f"Generating the requested report (Intent Confidence: **{intent.get('confidence')}%**). I have assigned this to the **{selected_agent}** to aggregate metrics, and **Decision Intelligence Agent** to check blockers. Plan **'{plan['title']}'** (Task #{db_task_id}) is executing."
        elif intent_type == "risk_analysis":
            response_text = f"Understood (Intent Confidence: **{intent.get('confidence')}%**). I have tasked the **{selected_agent}** to evaluate team ticket velocity and schedule variance. Monitor the generated plan **'{plan['title']}'** (Task #{db_task_id}) for live simulation updates."
        elif intent_type == "create_tasks":
            response_text = f"Translating high-level commands into tasks (Intent Confidence: **{intent.get('confidence')}%**). The **{selected_agent}** has started formulating individual tickets. Workload details are queued in plan **'{plan['title']}'** (Task #{db_task_id})."
        else:
            # Conversational / general query fallback
            response_text = "Hello! I am your Chief of Staff Agent. I coordinate calendars, reports, task creation, and team velocity. How can I help you optimize your business operations today?"
            if not settings.USE_MOCK_LLM:
                try:
                    prompt = f"""
                    You are Nexus AI, a helpful Enterprise Chief of Staff Agent. Generate a polite, concise conversational reply to this user message.
                    
                    User message: "{text}"
                    
                    Keep the response professional, friendly, and under 3 sentences.
                    """
                    async with httpx.AsyncClient(timeout=5.0) as client:
                        response = await client.post(
                            self.ollama_url,
                            json={
                                "model": settings.OLLAMA_MODEL,
                                "prompt": prompt,
                                "stream": False
                            }
                        )
                        if response.status_code == 200:
                            data = response.json()
                            response_text = data["response"].strip()
                except Exception as e:
                    print(f"Ollama conversational generate failed: {e}")
                    
        return {"response_text": response_text}
