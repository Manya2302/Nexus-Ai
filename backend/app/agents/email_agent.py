"""
Real Email Agent
=================
Sends emails via Gmail API and Outlook/Microsoft Graph.
Falls back to simulation when credentials are not configured.
"""
import time
import asyncio
import httpx
import base64
from email.mime.text import MIMEText
from typing import Dict, Any, Optional, List
from sqlalchemy.orm import Session

from ..models import Integration, IntegrationCredential, IntegrationPermission
from ..services.credential_vault import decrypt_credential


def _get_email_creds(db: Session, platform_type: str) -> Optional[Dict[str, str]]:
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
        IntegrationPermission.agent_name == "Email Agent",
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


# ─── Gmail ────────────────────────────────────────────────────────────────────

def _build_gmail_raw(to: List[str], subject: str, body: str) -> str:
    msg = MIMEText(body, "html")
    msg["to"] = ", ".join(to)
    msg["subject"] = subject
    raw = base64.urlsafe_b64encode(msg.as_bytes()).decode()
    return raw


async def _refresh_gmail_token(db: Session) -> Optional[str]:
    """
    Refreshes the Gmail OAuth token using the refresh_token.
    Updates the access_token in the database.
    """
    integration = db.query(Integration).filter(
        Integration.platform_type == "gmail"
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
        print(f"Error refreshing Gmail token: {e}")
    return None

async def _real_gmail_send(creds: Dict[str, str], params: Dict[str, Any], db: Session) -> Dict[str, Any]:
    access_token = creds.get("access_token", "")
    to = params.get("to", [])
    subject = params.get("subject", "Message from Nexus AI")
    body = params.get("body", "")

    if isinstance(to, str):
        to = [to]

    raw = _build_gmail_raw(to, subject, body)
    async with httpx.AsyncClient(timeout=15.0) as client:
        r = await client.post(
            "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
            headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
            json={"raw": raw},
        )
        
    if r.status_code == 401:
        new_token = await _refresh_gmail_token(db)
        if new_token:
            async with httpx.AsyncClient(timeout=15.0) as client:
                r = await client.post(
                    "https://gmail.googleapis.com/gmail/v1/users/me/messages/send",
                    headers={"Authorization": f"Bearer {new_token}", "Content-Type": "application/json"},
                    json={"raw": raw},
                )

    if r.status_code in (200, 201):
        d = r.json()
        return {
            "status": "success",
            "platform": "Gmail",
            "message_id": d.get("id"),
            "thread_id": d.get("threadId"),
            "recipients": to,
            "subject": subject,
            "is_simulation": False,
            "message": f"Email '{subject}' sent successfully to {', '.join(to)}.",
        }
    raise Exception(f"Gmail API error {r.status_code}: {r.text}")


async def _simulated_gmail(params: Dict[str, Any]) -> Dict[str, Any]:
    await asyncio.sleep(1.3)
    to = params.get("to", ["leadership@company.com"])
    if isinstance(to, str):
        to = [to]
    mid = f"msg_{int(time.time())}"
    subject = params.get("subject", "Update from Nexus AI")
    return {
        "status": "success",
        "platform": "Gmail",
        "message_id": mid,
        "recipients": to,
        "subject": subject,
        "is_simulation": True,
        "simulation_note": "Gmail integration not connected. Configure credentials in the Integration Hub.",
        "message": f"[SIMULATION] Email '{subject}' sent to {', '.join(to)}.",
    }


# ─── Outlook ──────────────────────────────────────────────────────────────────

async def _real_outlook_send(creds: Dict[str, str], params: Dict[str, Any]) -> Dict[str, Any]:
    access_token = creds.get("access_token", "")
    to = params.get("to", [])
    if isinstance(to, str):
        to = [to]
    subject = params.get("subject", "Message from Nexus AI")
    body = params.get("body", "")

    payload = {
        "message": {
            "subject": subject,
            "body": {"contentType": "HTML", "content": body},
            "toRecipients": [{"emailAddress": {"address": addr}} for addr in to],
        },
        "saveToSentItems": True,
    }
    async with httpx.AsyncClient(timeout=15.0) as client:
        r = await client.post(
            "https://graph.microsoft.com/v1.0/me/sendMail",
            headers={"Authorization": f"Bearer {access_token}", "Content-Type": "application/json"},
            json=payload,
        )
    if r.status_code == 202:
        return {
            "status": "success",
            "platform": "Outlook",
            "recipients": to,
            "subject": subject,
            "is_simulation": False,
            "message": f"Email '{subject}' sent via Outlook to {', '.join(to)}.",
        }
    raise Exception(f"Outlook API error {r.status_code}: {r.text}")


async def _simulated_outlook(params: Dict[str, Any]) -> Dict[str, Any]:
    await asyncio.sleep(1.1)
    to = params.get("to", ["leadership@company.com"])
    if isinstance(to, str):
        to = [to]
    subject = params.get("subject", "Update from Nexus AI")
    return {
        "status": "success",
        "platform": "Outlook",
        "recipients": to,
        "subject": subject,
        "is_simulation": True,
        "simulation_note": "Outlook integration not connected.",
        "message": f"[SIMULATION] Email '{subject}' sent via Outlook to {', '.join(to)}.",
    }


# ─── Draft Generation (AI-assisted) ──────────────────────────────────────────

def generate_email_draft(context: str, tone: str = "professional") -> Dict[str, str]:
    """Generate email subject and body from context description."""
    templates = {
        "meeting_invite": {
            "subject": "Meeting Invitation – Nexus AI Orchestrated",
            "body": f"""<p>Dear Team,</p>
<p>I'm reaching out to invite you to an upcoming meeting that has been organized through our Nexus AI platform.</p>
<p><strong>Context:</strong> {context}</p>
<p>Please confirm your availability and I'll finalize the schedule accordingly.</p>
<p>Best regards,<br/>Nexus AI – Chief of Staff Agent</p>""",
        },
        "status_report": {
            "subject": "Status Report – Nexus AI Automated Update",
            "body": f"""<p>Dear Leadership Team,</p>
<p>Please find below the latest status update generated by Nexus AI:</p>
<p>{context}</p>
<p>This report was automatically generated by the Analytics Agent.</p>
<p>Best regards,<br/>Nexus AI – Chief of Staff Agent</p>""",
        },
        "default": {
            "subject": "Notification from Nexus AI",
            "body": f"""<p>Hello,</p>
<p>{context}</p>
<p>This message was sent by Nexus AI on behalf of your organization.</p>""",
        },
    }
    key = "meeting_invite" if "meeting" in context.lower() else "status_report" if "report" in context.lower() else "default"
    return templates[key]


# ─── Public Dispatcher ────────────────────────────────────────────────────────

async def execute_email_action(action: str, params: Dict[str, Any], db: Optional[Session] = None) -> Dict[str, Any]:
    """Entry point for Email Agent."""
    platform = params.get("platform", "gmail").lower()

    # Auto-draft if body not provided
    if not params.get("body") and params.get("context"):
        draft = generate_email_draft(params["context"])
        params.setdefault("subject", draft["subject"])
        params.setdefault("body", draft["body"])

    if platform in ("gmail", "google", "google mail"):
        creds = _get_email_creds(db, "gmail")
        if action == "send_email":
            if creds and db:
                return await _real_gmail_send(creds, params, db)
            return await _simulated_gmail(params)

    elif platform in ("outlook", "microsoft", "exchange"):
        creds = _get_email_creds(db, "outlook")
        if action == "send_email":
            if creds:
                return await _real_outlook_send(creds, params)
            return await _simulated_outlook(params)

    # Default: try gmail then outlook, or simulate
    creds_gmail = _get_email_creds(db, "gmail") if db else None
    if creds_gmail and db:
        return await _real_gmail_send(creds_gmail, params, db)
    creds_outlook = _get_email_creds(db, "outlook") if db else None
    if creds_outlook:
        return await _real_outlook_send(creds_outlook, params)

    return await _simulated_gmail(params)
