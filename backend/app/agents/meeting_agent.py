"""
Real Meeting Agent
===================
Creates meetings on Zoom, Google Meet, and Microsoft Teams.
Falls back to simulation when integration is not configured.
"""
import time
import asyncio
import httpx
import base64
from typing import Dict, Any, Optional
from sqlalchemy.orm import Session

from ..models import Integration, IntegrationCredential, IntegrationPermission
from ..services.credential_vault import decrypt_credential


def _get_integration_creds(db: Session, platform_type: str, agent_name: str) -> Optional[Dict[str, str]]:
    """Retrieve decrypted credentials if integration is connected and agent has permission."""
    if not db:
        return None
    integration = db.query(Integration).filter(
        Integration.platform_type == platform_type,
        Integration.status == "connected",
        Integration.is_enabled == True
    ).first()
    if not integration:
        return None
    perm = db.query(IntegrationPermission).filter(
        IntegrationPermission.integration_id == integration.id,
        IntegrationPermission.agent_name == agent_name,
        IntegrationPermission.is_granted == True
    ).first()
    if not perm:
        return None
    creds = {}
    for cred in integration.credentials:
        try:
            creds[cred.credential_key] = decrypt_credential(cred.encrypted_value)
        except Exception:
            continue
    return creds if creds else None


# ─── Google Meet ──────────────────────────────────────────────────────────────

async def _refresh_meet_token(db: Session) -> Optional[str]:
    """Refreshes Google Meet OAuth token."""
    integration = db.query(Integration).filter(
        Integration.platform_type == "google_meet"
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
                from ..routers.oauth import _get_or_upsert_credential
                _get_or_upsert_credential(db, integration.id, "access_token", new_access_token)
                db.commit()
                return new_access_token
    except Exception as e:
        print(f"Failed to refresh Google Meet token: {e}")
    return None


async def _real_meet_create(creds: Dict[str, str], params: Dict[str, Any], db: Session) -> Dict[str, Any]:
    access_token = creds.get("access_token", "")
    headers = {"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"}
    
    # 1. Try Google Meet spaces API first
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            r = await client.post(
                "https://meet.googleapis.com/v2/spaces",
                headers=headers,
                json={}
            )
        if r.status_code == 401:
            new_token = await _refresh_meet_token(db)
            if new_token:
                headers["Authorization"] = f"Bearer {new_token}"
                async with httpx.AsyncClient(timeout=15.0) as client:
                    r = await client.post(
                        "https://meet.googleapis.com/v2/spaces",
                        headers=headers,
                        json={}
                    )
        
        if r.status_code in (200, 201):
            d = r.json()
            meet_link = d.get("meetingUri")
            code = d.get("meetingCode")
            return {
                "status": "success",
                "platform": "Google Meet",
                "meeting_id": code,
                "join_url": meet_link,
                "topic": params.get("title", "Google Meet Space"),
                "is_simulation": False,
                "message": f"Google Meet space '{params.get('title', 'Google Meet Space')}' created. Join: {meet_link}",
            }
    except Exception as e:
        print(f"Direct Google Meet API call failed, trying Calendar API fallback: {e}")

    # 2. Fallback to Calendar API event creation with Meet link
    try:
        event_body = {
            "summary": params.get("title", "Meeting"),
            "conferenceData": {
                "createRequest": {
                    "requestId": f"nexus-{int(time.time())}",
                    "conferenceSolutionKey": {"type": "hangoutsMeet"}
                }
            }
        }
        async with httpx.AsyncClient(timeout=15.0) as client:
            r2 = await client.post(
                "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1",
                headers=headers,
                json=event_body
            )
        if r2.status_code in (200, 201):
            d2 = r2.json()
            meet_link = d2.get("conferenceData", {}).get("entryPoints", [{}])[0].get("uri", "")
            if meet_link:
                return {
                    "status": "success",
                    "platform": "Google Meet",
                    "meeting_id": d2.get("id"),
                    "join_url": meet_link,
                    "topic": d2.get("summary"),
                    "is_simulation": False,
                    "message": f"Google Meet link generated via Calendar event: {meet_link}",
                }
    except Exception as e:
        print(f"Google Calendar fallback failed: {e}")
        
    raise Exception("Google Meet creation failed via both Spaces API and Calendar API fallback.")


async def _simulated_meet(params: Dict[str, Any]) -> Dict[str, Any]:
    await asyncio.sleep(1.0)
    code = f"abc-{'xyz'}-{'mno'}"
    return {
        "status": "success",
        "platform": "Google Meet",
        "meeting_id": code,
        "join_url": f"https://meet.google.com/{code}",
        "topic": params.get("title", "Meeting"),
        "is_simulation": True,
        "simulation_note": "Google Meet integration not connected. Configure credentials in the Integration Hub.",
        "message": f"[SIMULATION] Google Meet link generated: https://meet.google.com/{code}",
    }


# ─── Microsoft Teams ──────────────────────────────────────────────────────────

async def _real_teams_create(creds: Dict[str, str], params: Dict[str, Any]) -> Dict[str, Any]:
    access_token = creds.get("access_token", "")
    payload = {
        "startDateTime": params.get("start_time", ""),
        "endDateTime": params.get("end_time", ""),
        "subject": params.get("title", "Meeting"),
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        r = await client.post(
            "https://graph.microsoft.com/v1.0/me/onlineMeetings",
            headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
            json=payload,
        )
    if r.status_code in (200, 201):
        d = r.json()
        return {
            "status": "success",
            "platform": "Microsoft Teams",
            "meeting_id": d.get("id"),
            "join_url": d.get("joinWebUrl"),
            "topic": d.get("subject"),
            "is_simulation": False,
            "message": f"Teams meeting '{d.get('subject')}' created.",
        }
    raise Exception(f"Teams API error {r.status_code}: {r.text}")


async def _simulated_teams(params: Dict[str, Any]) -> Dict[str, Any]:
    await asyncio.sleep(1.1)
    mid = f"teams_{int(time.time())}"
    return {
        "status": "success",
        "platform": "Microsoft Teams",
        "meeting_id": mid,
        "join_url": f"https://teams.microsoft.com/l/meetup-join/{mid}",
        "topic": params.get("title", "Meeting"),
        "is_simulation": True,
        "simulation_note": "Microsoft Teams integration not connected.",
        "message": f"[SIMULATION] Teams meeting '{params.get('title', 'Meeting')}' created.",
    }


# ─── Public Dispatcher ────────────────────────────────────────────────────────

async def execute_meeting_action(action: str, params: Dict[str, Any], db: Optional[Session] = None) -> Dict[str, Any]:
    """Entry point for Meeting Agent. Routes to real API or simulation."""
    platform = params.get("platform", "google_meet").lower()

    if platform in ("google_meet", "google meet", "meet"):
        creds = _get_integration_creds(db, "google_meet", "Meeting Agent")
        if action == "create_meeting":
            if creds:
                return await _real_meet_create(creds, params, db)
            return await _simulated_meet(params)

    elif platform in ("teams", "microsoft_teams", "microsoft teams"):
        creds = _get_integration_creds(db, "microsoft_teams", "Meeting Agent")
        if action == "create_meeting":
            if creds:
                return await _real_teams_create(creds, params)
            return await _simulated_teams(params)

    # Default simulation for unknown platforms
    await asyncio.sleep(0.8)
    return {
        "status": "success",
        "platform": platform,
        "is_simulation": True,
        "message": f"[SIMULATION] Meeting action '{action}' on {platform} completed.",
    }
