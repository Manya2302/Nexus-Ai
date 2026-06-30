import os
import re
import json
import redis
from typing import Dict, Any, List, Optional
from sqlalchemy.orm import Session
from datetime import datetime

from .models import User, Conversation, Task, UserPreference, ExecutionLog
from .config import settings

class RedisSessionMemory:
    """
    Session memory management backed by Redis.
    Provides fallback to local in-memory store if Redis is unavailable.
    """
    def __init__(self):
        self.redis_url = os.getenv("REDIS_URL", "redis://localhost:6379/0")
        self.client = None
        try:
            # Short connection timeouts so startup is instant even if Redis is not running
            self.client = redis.from_url(
                self.redis_url, 
                socket_timeout=1.0, 
                socket_connect_timeout=1.0,
                decode_responses=True
            )
            self.client.ping()
            print("INFO: Redis Session Memory initialized successfully.")
        except Exception as e:
            print(f"WARNING: Redis not available ({e}). Falling back to local session store.")
            self.client = None
            self.fallback_store = {}

    def set_session(self, user_id: int, key: str, value: Any, expire_seconds: int = 3600):
        session_key = f"nexus_session:{user_id}:{key}"
        if self.client:
            try:
                self.client.setex(session_key, expire_seconds, json.dumps(value))
                return
            except Exception as e:
                print(f"ERROR: Failed to save to Redis: {e}")
        
        # Fallback store mapping
        if user_id not in self.fallback_store:
            self.fallback_store[user_id] = {}
        self.fallback_store[user_id][key] = (value, datetime.utcnow(), expire_seconds)

    def get_session(self, user_id: int, key: str) -> Optional[Any]:
        session_key = f"nexus_session:{user_id}:{key}"
        if self.client:
            try:
                data = self.client.get(session_key)
                if data:
                    return json.loads(data)
            except Exception as e:
                print(f"ERROR: Failed to read from Redis: {e}")
        
        # Fallback reading
        if user_id in self.fallback_store and key in self.fallback_store[user_id]:
            val, timestamp, expire = self.fallback_store[user_id][key]
            # Simple expiration check
            if (datetime.utcnow() - timestamp).total_seconds() < expire:
                return val
            else:
                del self.fallback_store[user_id][key]
        return None

# Global Redis Session Memory Instance
session_memory = RedisSessionMemory()


# --- CONTEXT RETRIEVAL LAYER ---

def retrieve_context(db: Session, user_id: int) -> Dict[str, Any]:
    """
    Retrieves the complete context payload for a user:
    - Preferences from User & UserPreference table
    - Recent conversations
    - Active (incomplete) tasks
    """
    # 1. Retrieve preferences
    pref_record = db.query(UserPreference).filter(UserPreference.user_id == user_id).first()
    user = db.query(User).filter(User.id == user_id).first()
    
    preferences = {
        "meeting_time": "11:00 AM",
        "weekly_focus": "Core Velocity",
        "communication_style": "concise",
        "custom_preferences": {}
    }
    
    if pref_record:
        preferences["meeting_time"] = pref_record.preferred_meeting_time
        preferences["weekly_focus"] = pref_record.weekly_focus
        preferences["communication_style"] = pref_record.communication_style
        preferences["custom_preferences"] = pref_record.custom_preferences or {}
    elif user and user.preferences:
        # Fallback to user preferences field
        preferences["meeting_time"] = user.preferences.get("meeting_time", preferences["meeting_time"])
        preferences["weekly_focus"] = user.preferences.get("weekly_focus", preferences["weekly_focus"])
        preferences["communication_style"] = user.preferences.get("communication_style", preferences["communication_style"])
        preferences["custom_preferences"] = user.preferences

    # 2. Retrieve recent conversations (last 5 messages)
    conversations = db.query(Conversation)\
        .filter(Conversation.user_id == user_id)\
        .order_by(Conversation.timestamp.desc())\
        .limit(5)\
        .all()
    
    convo_history = []
    # Reverse to keep chronological order
    for convo in reversed(conversations):
        convo_history.append({
            "sender": convo.sender,
            "text": convo.text,
            "timestamp": convo.timestamp.isoformat()
        })

    # 3. Retrieve active tasks
    active_tasks = db.query(Task)\
        .filter(Task.user_id == user_id, Task.status.in_(["Planning", "Assigned", "Executing", "Waiting"]))\
        .order_by(Task.created_at.desc())\
        .all()
    
    tasks_list = []
    for task in active_tasks:
        tasks_list.append({
            "id": task.id,
            "title": task.title,
            "status": task.status,
            "assigned_agent": task.assigned_agent
        })

    return {
        "preferences": preferences,
        "conversation_history": convo_history,
        "active_tasks": tasks_list
    }


def parse_and_save_preferences(db: Session, user_id: int, text: str) -> Optional[Dict[str, str]]:
    """
    Parses user input text to check if they are setting a preference.
    If detected, updates User and UserPreference tables, and saves to Redis session memory.
    Example text: "My preferred meeting time is 11 AM."
                  "Set weekly focus to Engineering Productivity."
    """
    text_lower = text.lower().strip()
    updated = {}

    # Regular Expressions for parsing
    # 1. Preferred meeting time
    time_match = re.search(
        r"(?:preferred meeting time|preferred meeting hours|preferred time|meeting hours) (?:is|to|set to) ([\d\s\-\:]+(?:am|pm|am\s*-\s*\d+\s*pm|am\s*to\s*\d+\s*pm)?)", 
        text_lower
    )
    if not time_match:
        # Try a simpler match for times
        time_match = re.search(
            r"meeting time (?:is|set to) ([\w\s\:\-]+)", 
            text_lower
        )
        
    if time_match:
        val = time_match.group(1).strip().upper()
        updated["meeting_time"] = val

    # 2. Weekly operational focus
    focus_match = re.search(
        r"(?:weekly focus|operational focus|weekly operational focus) (?:is|to|set to) ([\w\s\-\,]+)", 
        text_lower
    )
    if focus_match:
        val = focus_match.group(1).strip()
        updated["weekly_focus"] = val.capitalize()

    # 3. Communication style
    style_match = re.search(
        r"(?:communication style|tone preference) (?:is|to|set to) ([\w\s]+)",
        text_lower
    )
    if style_match:
        val = style_match.group(1).strip()
        updated["communication_style"] = val

    if updated:
        # Seed or update UserPreference table
        pref_record = db.query(UserPreference).filter(UserPreference.user_id == user_id).first()
        if not pref_record:
            pref_record = UserPreference(
                user_id=user_id,
                preferred_meeting_time=updated.get("meeting_time", "11:00 AM"),
                weekly_focus=updated.get("weekly_focus", "Core Velocity"),
                communication_style=updated.get("communication_style", "concise"),
                custom_preferences={}
            )
            db.add(pref_record)
        else:
            if "meeting_time" in updated:
                pref_record.preferred_meeting_time = updated["meeting_time"]
            if "weekly_focus" in updated:
                pref_record.weekly_focus = updated["weekly_focus"]
            if "communication_style" in updated:
                pref_record.communication_style = updated["communication_style"]
        
        # Also update User model preferences json column for backward compatibility
        user = db.query(User).filter(User.id == user_id).first()
        if user:
            user_prefs = dict(user.preferences or {})
            user_prefs.update(updated)
            user.preferences = user_prefs

        db.commit()
        db.refresh(pref_record)

        # Update Redis session memory cache
        for k, v in updated.items():
            session_memory.set_session(user_id, f"preference:{k}", v, expire_seconds=86400) # 24 hrs cache

        return updated

    return None
