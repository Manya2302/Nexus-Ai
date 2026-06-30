"""
OAuth Integration Router
=========================
Handles browser-based OAuth 2.0 flows for platforms that require user consent
(Google Calendar, Gmail, Microsoft Teams, Outlook).

Flow:
  1. Frontend calls GET /oauth/google/start?integration_id={id}
     → Backend reads stored client_id from vault, returns the Google consent URL.
  2. Frontend opens a popup window to that URL.
  3. User signs in and consents on Google's page.
  4. Google redirects to GET /oauth/google/callback?code=xxx&state={id}
     → Backend exchanges code for access_token + refresh_token.
     → Stores both encrypted in the vault.
     → Returns an HTML page that closes the popup and signals the parent window.
"""
import httpx
from fastapi import APIRouter, HTTPException, Depends, Query
from fastapi.responses import HTMLResponse
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Integration, IntegrationCredential
from ..services.credential_vault import encrypt_credential, decrypt_credential

router = APIRouter(prefix="/oauth", tags=["OAuth Flows"])

# ─── Constants ─────────────────────────────────────────────────────────────────
GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth"
GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token"
GOOGLE_SCOPES = {
    "google_calendar": "https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events",
    "gmail":           "https://www.googleapis.com/auth/gmail.send https://www.googleapis.com/auth/gmail.compose",
    "google_meet":     "https://www.googleapis.com/auth/meetings.space.created https://www.googleapis.com/auth/calendar https://www.googleapis.com/auth/calendar.events",
}
# This URI must be registered in Google Cloud Console
GOOGLE_REDIRECT_URI = "http://localhost:8000/api/v1/oauth/google/callback"

MICROSOFT_AUTH_URL   = "https://login.microsoftonline.com/{tenant_id}/oauth2/v2.0/authorize"
MICROSOFT_TOKEN_URL  = "https://login.microsoftonline.com/{tenant_id}/oauth2/v2.0/token"
MICROSOFT_SCOPES = {
    "microsoft_teams": "https://graph.microsoft.com/OnlineMeetings.ReadWrite https://graph.microsoft.com/Calendars.ReadWrite offline_access",
    "outlook":         "https://graph.microsoft.com/Mail.Send https://graph.microsoft.com/Calendars.ReadWrite offline_access",
}
MICROSOFT_REDIRECT_URI = "http://localhost:8000/api/v1/oauth/microsoft/callback"


# ─── Helpers ──────────────────────────────────────────────────────────────────

def _get_or_upsert_credential(db: Session, integration_id: int, key: str, value: str):
    """Encrypt and upsert a credential for an integration."""
    cred = db.query(IntegrationCredential).filter(
        IntegrationCredential.integration_id == integration_id,
        IntegrationCredential.credential_key == key,
    ).first()
    encrypted = encrypt_credential(value)
    if cred:
        cred.encrypted_value = encrypted
    else:
        db.add(IntegrationCredential(
            integration_id=integration_id,
            credential_key=key,
            encrypted_value=encrypted,
        ))


def _get_decrypted_creds(db: Session, integration_id: int) -> dict:
    """Return all decrypted credentials for an integration."""
    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integration:
        raise HTTPException(status_code=404, detail="Integration not found")
    result = {}
    for c in integration.credentials:
        try:
            result[c.credential_key] = decrypt_credential(c.encrypted_value)
        except Exception:
            pass
    return result


def _success_html(message: str) -> str:
    return f"""
    <!DOCTYPE html>
    <html>
    <head><title>Connected!</title></head>
    <body style="font-family:sans-serif;background:#0a0c10;color:#10b981;display:flex;align-items:center;justify-content:center;height:100vh;flex-direction:column;gap:16px;">
      <div style="font-size:48px">✅</div>
      <h2 style="margin:0">{message}</h2>
      <p style="color:#9ca3af;">This window will close automatically.</p>
      <script>
        // Signal the parent window, then close
        if (window.opener) {{
          window.opener.postMessage({{type:'oauth_success',message:'{message}'}}, '*');
        }}
        setTimeout(() => window.close(), 1500);
      </script>
    </body>
    </html>
    """


def _error_html(message: str) -> str:
    return f"""
    <!DOCTYPE html>
    <html>
    <head><title>Error</title></head>
    <body style="font-family:sans-serif;background:#0a0c10;color:#f43f5e;display:flex;align-items:center;justify-content:center;height:100vh;flex-direction:column;gap:16px;">
      <div style="font-size:48px">❌</div>
      <h2 style="margin:0">Connection Failed</h2>
      <p style="color:#9ca3af;">{message}</p>
      <script>
        if (window.opener) {{
          window.opener.postMessage({{type:'oauth_error',message:'{message}'}}, '*');
        }}
        setTimeout(() => window.close(), 3000);
      </script>
    </body>
    </html>
    """


# ─── Google OAuth ─────────────────────────────────────────────────────────────

@router.get("/google/start")
async def google_oauth_start(
    integration_id: int = Query(...),
    db: Session = Depends(get_db),
):
    """Returns a Google OAuth consent URL. Frontend opens this in a popup."""
    creds = _get_decrypted_creds(db, integration_id)
    client_id = creds.get("client_id")
    if not client_id:
        raise HTTPException(status_code=400, detail="client_id not stored yet. Please save credentials first.")

    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    scopes = GOOGLE_SCOPES.get(integration.platform_type, GOOGLE_SCOPES["google_calendar"])

    params = (
        f"client_id={client_id}"
        f"&redirect_uri={GOOGLE_REDIRECT_URI}"
        f"&response_type=code"
        f"&scope={scopes.replace(' ', '%20')}"
        f"&access_type=offline"
        f"&prompt=consent"
        f"&state={integration_id}"
    )
    url = f"{GOOGLE_AUTH_URL}?{params}"
    return {"url": url, "redirect_uri": GOOGLE_REDIRECT_URI}


@router.get("/google/callback", response_class=HTMLResponse)
async def google_oauth_callback(
    code: str = Query(None),
    state: str = Query(None),  # integration_id
    error: str = Query(None),
    db: Session = Depends(get_db),
):
    """Google redirects here after user consents. Exchanges code for tokens and stores them."""
    if error:
        return HTMLResponse(_error_html(f"Google denied access: {error}"))

    if not code or not state:
        return HTMLResponse(_error_html("Missing authorization code or state."))

    try:
        integration_id = int(state)
    except ValueError:
        return HTMLResponse(_error_html("Invalid state parameter."))

    creds = _get_decrypted_creds(db, integration_id)
    client_id     = creds.get("client_id")
    client_secret = creds.get("client_secret")

    if not client_id or not client_secret:
        return HTMLResponse(_error_html("client_id / client_secret not stored. Save credentials first."))

    # Exchange authorization code for access_token + refresh_token
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                GOOGLE_TOKEN_URL,
                data={
                    "code": code,
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "redirect_uri": GOOGLE_REDIRECT_URI,
                    "grant_type": "authorization_code",
                },
            )
        if response.status_code != 200:
            return HTMLResponse(_error_html(f"Token exchange failed: {response.text}"))

        tokens = response.json()
        access_token  = tokens.get("access_token")
        refresh_token = tokens.get("refresh_token")

        if not access_token:
            return HTMLResponse(_error_html("No access_token in response."))

        # Store tokens encrypted in vault
        _get_or_upsert_credential(db, integration_id, "access_token", access_token)
        if refresh_token:
            _get_or_upsert_credential(db, integration_id, "refresh_token", refresh_token)
        db.commit()

        # Mark integration as needing validation (not yet connected — still needs validate step)
        integration = db.query(Integration).filter(Integration.id == integration_id).first()
        if integration:
            integration.status = "credentials_stored"
            db.commit()

        return HTMLResponse(_success_html("Google account connected! Tokens stored securely."))

    except Exception as e:
        return HTMLResponse(_error_html(str(e)))


# ─── Microsoft OAuth ──────────────────────────────────────────────────────────

@router.get("/microsoft/start")
async def microsoft_oauth_start(
    integration_id: int = Query(...),
    db: Session = Depends(get_db),
):
    """Returns a Microsoft OAuth consent URL. Frontend opens this in a popup."""
    creds = _get_decrypted_creds(db, integration_id)
    client_id = creds.get("client_id")
    tenant_id = creds.get("tenant_id", "common")
    if not client_id:
        raise HTTPException(status_code=400, detail="client_id not stored yet. Please save credentials first.")

    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    scopes = MICROSOFT_SCOPES.get(integration.platform_type, MICROSOFT_SCOPES["microsoft_teams"])
    auth_url = MICROSOFT_AUTH_URL.format(tenant_id=tenant_id)

    params = (
        f"client_id={client_id}"
        f"&redirect_uri={MICROSOFT_REDIRECT_URI}"
        f"&response_type=code"
        f"&scope={scopes.replace(' ', '%20')}"
        f"&state={integration_id}"
    )
    url = f"{auth_url}?{params}"
    return {"url": url, "redirect_uri": MICROSOFT_REDIRECT_URI}


@router.get("/microsoft/callback", response_class=HTMLResponse)
async def microsoft_oauth_callback(
    code: str = Query(None),
    state: str = Query(None),
    error: str = Query(None),
    db: Session = Depends(get_db),
):
    """Microsoft redirects here. Exchanges code for tokens and stores them."""
    if error:
        return HTMLResponse(_error_html(f"Microsoft denied access: {error}"))
    if not code or not state:
        return HTMLResponse(_error_html("Missing authorization code or state."))

    try:
        integration_id = int(state)
    except ValueError:
        return HTMLResponse(_error_html("Invalid state parameter."))

    creds = _get_decrypted_creds(db, integration_id)
    client_id     = creds.get("client_id")
    client_secret = creds.get("client_secret")
    tenant_id     = creds.get("tenant_id", "common")

    if not client_id or not client_secret:
        return HTMLResponse(_error_html("client_id / client_secret not stored. Save credentials first."))

    try:
        token_url = MICROSOFT_TOKEN_URL.format(tenant_id=tenant_id)
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.post(
                token_url,
                data={
                    "code": code,
                    "client_id": client_id,
                    "client_secret": client_secret,
                    "redirect_uri": MICROSOFT_REDIRECT_URI,
                    "grant_type": "authorization_code",
                },
            )
        if response.status_code != 200:
            return HTMLResponse(_error_html(f"Token exchange failed: {response.text}"))

        tokens = response.json()
        access_token  = tokens.get("access_token")
        refresh_token = tokens.get("refresh_token")

        if not access_token:
            return HTMLResponse(_error_html("No access_token in response."))

        _get_or_upsert_credential(db, integration_id, "access_token", access_token)
        if refresh_token:
            _get_or_upsert_credential(db, integration_id, "refresh_token", refresh_token)
        db.commit()

        integration = db.query(Integration).filter(Integration.id == integration_id).first()
        if integration:
            integration.status = "credentials_stored"
            db.commit()

        return HTMLResponse(_success_html("Microsoft account connected! Tokens stored securely."))

    except Exception as e:
        return HTMLResponse(_error_html(str(e)))
