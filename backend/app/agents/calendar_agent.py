"""
Real Calendar Agent
====================
Executes real scheduling actions against Google Calendar API when credentials
are configured. Falls back to intelligent simulation with detailed output when
integration is not yet connected.
"""
import time
import datetime
import asyncio
import httpx
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session

from ..models import Integration, IntegrationCredential, IntegrationPermission
from ..services.credential_vault import decrypt_credential


# ─── Permission Check ─────────────────────────────────────────────────────────

def _get_calendar_credentials(db: Session) -> Optional[Dict[str, str]]:
    """
    Retrieve decrypted Google Calendar credentials from the vault.
    Returns None if integration not connected or Calendar Agent lacks permission.
    """
    integration = db.query(Integration).filter(
        Integration.platform_type == "google_calendar",
        Integration.status == "connected",
        Integration.is_enabled == True
    ).first()
    
    if not integration:
        return None
    
    # Check Calendar Agent permission
    permission = db.query(IntegrationPermission).filter(
        IntegrationPermission.integration_id == integration.id,
        IntegrationPermission.agent_name == "Calendar Agent",
        IntegrationPermission.is_granted == True
    ).first()
    
    if not permission:
        return None
    
    # Decrypt credentials from vault
    creds = {}
    for cred in integration.credentials:
        try:
            creds[cred.credential_key] = decrypt_credential(cred.encrypted_value)
        except Exception:
            continue
    
    return creds if creds else None


# ─── Real API Actions ─────────────────────────────────────────────────────────

async def _refresh_google_token(db: Session) -> Optional[str]:
    """
    Refreshes the Google Calendar OAuth token using the refresh_token.
    Updates the access_token in the database.
    """
    integration = db.query(Integration).filter(
        Integration.platform_type == "google_calendar"
    ).first()
    if not integration:
        return None
        
    creds = {}
    for cred in integration.credentials:
        try:
            creds[cred.credential_key] = decrypt_credential(cred.encrypted_value)
        except Exception:
            continue
            
    client_id = creds.get("client_id")
    client_secret = creds.get("client_secret")
    refresh_token = creds.get("refresh_token")
    
    if not client_id or not client_secret or not refresh_token:
        return None
        
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                "https://oauth2.googleapis.com/token",
                data={
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "refresh_token": refresh_token,
                    "grant_type": "refresh_token",
                }
            )
        if response.status_code == 200:
            tokens = response.json()
            new_access_token = tokens.get("access_token")
            if new_access_token:
                # Find credential record or create it
                from ..routers.oauth import _get_or_upsert_credential
                _get_or_upsert_credential(db, integration.id, "access_token", new_access_token)
                db.commit()
                return new_access_token
    except Exception as e:
        print(f"Error refreshing Google token: {e}")
    return None

async def _real_create_event(creds: Dict[str, str], params: Dict[str, Any], db: Session) -> Dict[str, Any]:
    """Create a real Google Calendar event."""
    access_token = creds.get("access_token", "")
    
    # Build event payload
    event_body = {
        "summary": params.get("title", "Meeting"),
        "description": params.get("description", ""),
        "start": {
            "dateTime": params.get("start_time", datetime.datetime.utcnow().isoformat() + "Z"),
            "timeZone": params.get("timezone", "UTC"),
        },
        "end": {
            "dateTime": params.get("end_time", (datetime.datetime.utcnow() + datetime.timedelta(hours=1)).isoformat() + "Z"),
            "timeZone": params.get("timezone", "UTC"),
        },
        "attendees": [{"email": e} for e in params.get("attendees", [])],
        "conferenceData": {
            "createRequest": {"requestId": f"nexus-{int(time.time())}", "conferenceSolutionKey": {"type": "hangoutsMeet"}},
        },
    }
    
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.post(
            "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1",
            headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
            json=event_body,
        )
        
    if response.status_code == 401:
        new_token = await _refresh_google_token(db)
        if new_token:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.post(
                    "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1",
                    headers={"Authorization": f"Bearer {new_token}", "Content-Type": "application/json"},
                    json=event_body,
                )
    
    if response.status_code in (200, 201):
        data = response.json()
        meet_link = data.get("conferenceData", {}).get("entryPoints", [{}])[0].get("uri", "")
        return {
            "status": "success",
            "event_id": data.get("id"),
            "event_url": data.get("htmlLink"),
            "meet_link": meet_link,
            "title": data.get("summary"),
            "start": data.get("start", {}).get("dateTime"),
            "end": data.get("end", {}).get("dateTime"),
            "is_simulation": False,
            "message": f"Event '{data.get('summary')}' created successfully.",
        }
    else:
        raise Exception(f"Google Calendar API error {response.status_code}: {response.text}")


async def _real_check_availability(creds: Dict[str, str], params: Dict[str, Any], db: Session) -> Dict[str, Any]:
    """Check free/busy availability via Google Calendar FreeBusy API."""
    access_token = creds.get("access_token", "")
    
    time_min = params.get("time_min", datetime.datetime.utcnow().isoformat() + "Z")
    time_max = params.get("time_max", (datetime.datetime.utcnow() + datetime.timedelta(days=7)).isoformat() + "Z")
    
    async with httpx.AsyncClient(timeout=10.0) as client:
        response = await client.post(
            "https://www.googleapis.com/calendar/v3/freeBusy",
            headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
            json={"timeMin": time_min, "timeMax": time_max, "items": [{"id": "primary"}]},
        )
        
    if response.status_code == 401:
        new_token = await _refresh_google_token(db)
        if new_token:
            async with httpx.AsyncClient(timeout=10.0) as client:
                response = await client.post(
                    "https://www.googleapis.com/calendar/v3/freeBusy",
                    headers={"Authorization": f"Bearer {new_token}", "Content-Type": "application/json"},
                    json={"timeMin": time_min, "timeMax": time_max, "items": [{"id": "primary"}]},
                )
    
    if response.status_code == 200:
        data = response.json()
        busy_slots = data.get("calendars", {}).get("primary", {}).get("busy", [])
        return {
            "status": "success",
            "busy_slots": busy_slots,
            "busy_count": len(busy_slots),
            "is_simulation": False,
            "message": f"Found {len(busy_slots)} busy slots in the requested window.",
        }
    else:
        raise Exception(f"FreeBusy API error {response.status_code}: {response.text}")


# ─── Simulation Fallback ──────────────────────────────────────────────────────

async def _simulated_create_event(params: Dict[str, Any]) -> Dict[str, Any]:
    await asyncio.sleep(1.5)
    event_id = f"sim_gcal_{int(time.time())}"
    meet_id = f"abc-defg-{''.join([str(i) for i in range(3, 6)])}"
    return {
        "status": "success",
        "event_id": event_id,
        "event_url": f"https://calendar.google.com/event?eid={event_id}",
        "meet_link": f"https://meet.google.com/{meet_id}",
        "title": params.get("title", "Leadership Meeting"),
        "start": params.get("start_time", "Tomorrow at 11:00 AM"),
        "end": params.get("end_time", "Tomorrow at 12:00 PM"),
        "attendees": params.get("attendees", ["leadership@company.com"]),
        "is_simulation": True,
        "simulation_note": "Google Calendar integration not connected. Configure credentials in the Integration Hub to schedule real events.",
        "message": f"[SIMULATION] Event '{params.get('title', 'Meeting')}' created. Connect Google Calendar in the Integration Hub for real scheduling.",
    }


async def _simulated_check_availability(params: Dict[str, Any]) -> Dict[str, Any]:
    await asyncio.sleep(0.8)
    return {
        "status": "success",
        "available_slots": [
            {"start": "Tomorrow 10:00 AM", "end": "Tomorrow 11:00 AM"},
            {"start": "Tomorrow 2:00 PM", "end": "Tomorrow 3:30 PM"},
            {"start": "Day after tomorrow 11:00 AM", "end": "Day after tomorrow 12:00 PM"},
        ],
        "is_simulation": True,
        "message": "[SIMULATION] Availability check complete. 3 open slots found.",
    }


# ─── Public Dispatcher ────────────────────────────────────────────────────────

async def execute_calendar_action(action: str, params: Dict[str, Any], db: Optional[Session] = None) -> Dict[str, Any]:
    """
    Main entry point for Calendar Agent.
    Routes to real API if integration is connected, otherwise intelligent simulation.
    """
    creds = _get_calendar_credentials(db) if db else None
    
    if action == "create_event":
        if creds and db:
            return await _real_create_event(creds, params, db)
        return await _simulated_create_event(params)
    
    elif action == "check_availability":
        if creds and db:
            return await _real_check_availability(creds, params, db)
        return await _simulated_check_availability(params)
    
    else:
        await asyncio.sleep(1)
        return {
            "status": "success",
            "is_simulation": True,
            "message": f"[SIMULATION] Calendar action '{action}' completed.",
        }
