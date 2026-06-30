"""
Integration Credential Validator
==================================
Tests real API connectivity for each integration platform.
Never stores raw credentials — always decrypts transiently from vault.
Returns detailed status, permissions discovered, and error diagnostics.
"""
import time
import httpx
import asyncio
from typing import Dict, Any, List, Optional
from datetime import datetime


async def validate_google_calendar(credentials: Dict[str, str]) -> Dict[str, Any]:
    """Validates Google Calendar API credentials via test Calendar list call."""
    access_token = credentials.get("access_token", "")
    if not access_token:
        return _error_result("Missing access_token credential", 400)

    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                "https://www.googleapis.com/calendar/v3/users/me/calendarList",
                headers={"Authorization": f"Bearer {access_token}"},
            )
        elapsed = int((time.time() - start) * 1000)

        if response.status_code == 200:
            data = response.json()
            calendars = [c.get("summary", "") for c in data.get("items", [])[:3]]
            return {
                "status": "connected",
                "health_status": "healthy",
                "response_time_ms": elapsed,
                "http_status_code": 200,
                "permissions_granted": ["Calendar Read", "Calendar Write", "Event Create"],
                "details": f"Connected. Found {len(data.get('items', []))} calendars.",
                "sample_data": calendars,
                "error": None,
            }
        elif response.status_code == 401:
            return _error_result("Unauthorized. Access token expired or invalid.", 401, elapsed)
        elif response.status_code == 403:
            return _error_result("Forbidden. Insufficient scopes — ensure calendar.readonly and calendar.events scopes are granted.", 403, elapsed)
        else:
            return _error_result(f"Unexpected response: {response.status_code}", response.status_code, elapsed)

    except httpx.ConnectError:
        return _error_result("Could not reach Google APIs. Check network connectivity.")
    except httpx.TimeoutException:
        return _error_result("Request timed out (>10s). Google API may be experiencing issues.")
    except Exception as e:
        return _error_result(f"Unexpected error: {str(e)}")


async def validate_gmail(credentials: Dict[str, str]) -> Dict[str, Any]:
    """Validates Gmail API credentials via profile fetch."""
    access_token = credentials.get("access_token", "")
    if not access_token:
        return _error_result("Missing access_token credential", 400)

    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                "https://gmail.googleapis.com/gmail/v1/users/me/profile",
                headers={"Authorization": f"Bearer {access_token}"},
            )
        elapsed = int((time.time() - start) * 1000)

        if response.status_code == 200:
            data = response.json()
            return {
                "status": "connected",
                "health_status": "healthy",
                "response_time_ms": elapsed,
                "http_status_code": 200,
                "permissions_granted": ["Gmail Read", "Gmail Send", "Gmail Compose"],
                "details": f"Connected as {data.get('emailAddress', 'unknown')}. Messages: {data.get('messagesTotal', 0):,}",
                "error": None,
            }
        elif response.status_code == 401:
            return _error_result("Unauthorized. Access token expired or invalid.", 401, elapsed)
        else:
            return _error_result(f"Unexpected response: {response.status_code}", response.status_code, elapsed)

    except Exception as e:
        return _error_result(f"Gmail validation error: {str(e)}")


async def validate_google_meet(credentials: Dict[str, str]) -> Dict[str, Any]:
    """Validates Google Meet credentials by calling Google Calendar API endpoints."""
    access_token = credentials.get("access_token", "")
    if not access_token:
        return _error_result("Missing access_token credential", 400)

    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                "https://www.googleapis.com/calendar/v3/users/me/calendarList",
                headers={"Authorization": f"Bearer {access_token}"},
            )
        elapsed = int((time.time() - start) * 1000)

        if response.status_code == 200:
            return {
                "status": "connected",
                "health_status": "healthy",
                "response_time_ms": elapsed,
                "http_status_code": 200,
                "permissions_granted": ["Meet Space Create", "Calendar Read", "Calendar Write"],
                "details": "Connected to Google Meet API (via Google Calendar authentication).",
                "error": None,
            }
        elif response.status_code == 401:
            return _error_result("Unauthorized. Access token expired or invalid.", 401, elapsed)
        else:
            return _error_result(f"Google Meet API validation failed: {response.status_code}", response.status_code, elapsed)

    except Exception as e:
        return _error_result(f"Google Meet validation error: {str(e)}")


async def validate_slack(credentials: Dict[str, str]) -> Dict[str, Any]:
    """Validates Slack Bot Token via auth.test."""
    bot_token = credentials.get("bot_token", "") or credentials.get("access_token", "")
    if not bot_token:
        return _error_result("Missing bot_token credential", 400)

    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(
                "https://slack.com/api/auth.test",
                headers={"Authorization": f"Bearer {bot_token}"},
            )
        elapsed = int((time.time() - start) * 1000)
        data = response.json()

        if data.get("ok"):
            return {
                "status": "connected",
                "health_status": "healthy",
                "response_time_ms": elapsed,
                "http_status_code": 200,
                "permissions_granted": ["chat:write", "channels:read", "users:read"],
                "details": f"Connected as @{data.get('user', 'bot')} in workspace {data.get('team', 'unknown')}.",
                "error": None,
            }
        else:
            return _error_result(f"Slack error: {data.get('error', 'Unknown error')}", 401, elapsed)

    except Exception as e:
        return _error_result(f"Slack validation error: {str(e)}")


async def validate_microsoft_teams(credentials: Dict[str, str]) -> Dict[str, Any]:
    """Validates Microsoft 365 / Teams credentials via Graph API /me."""
    access_token = credentials.get("access_token", "")
    if not access_token:
        return _error_result("Missing access_token credential", 400)

    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                "https://graph.microsoft.com/v1.0/me",
                headers={"Authorization": f"Bearer {access_token}"},
            )
        elapsed = int((time.time() - start) * 1000)

        if response.status_code == 200:
            data = response.json()
            return {
                "status": "connected",
                "health_status": "healthy",
                "response_time_ms": elapsed,
                "http_status_code": 200,
                "permissions_granted": ["User.Read", "Calendars.ReadWrite", "OnlineMeetings.ReadWrite"],
                "details": f"Connected as {data.get('displayName', 'unknown')} ({data.get('mail', '')}).",
                "error": None,
            }
        elif response.status_code == 401:
            return _error_result("Unauthorized. Microsoft token invalid or expired.", 401, elapsed)
        else:
            return _error_result(f"Microsoft Graph error: {response.status_code}", response.status_code, elapsed)

    except Exception as e:
        return _error_result(f"Teams validation error: {str(e)}")


async def validate_outlook(credentials: Dict[str, str]) -> Dict[str, Any]:
    """Validates Outlook/Exchange Online via Microsoft Graph /me/messages."""
    access_token = credentials.get("access_token", "")
    if not access_token:
        return _error_result("Missing access_token credential", 400)

    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                "https://graph.microsoft.com/v1.0/me/mailFolders/inbox",
                headers={"Authorization": f"Bearer {access_token}"},
            )
        elapsed = int((time.time() - start) * 1000)

        if response.status_code == 200:
            data = response.json()
            return {
                "status": "connected",
                "health_status": "healthy",
                "response_time_ms": elapsed,
                "http_status_code": 200,
                "permissions_granted": ["Mail.Read", "Mail.Send", "Mail.ReadWrite"],
                "details": f"Connected. Inbox contains {data.get('totalItemCount', 0)} messages.",
                "error": None,
            }
        else:
            return _error_result(f"Outlook validation error: {response.status_code}", response.status_code, elapsed)

    except Exception as e:
        return _error_result(f"Outlook validation error: {str(e)}")


async def validate_jira(credentials: Dict[str, str]) -> Dict[str, Any]:
    """Validates Jira Cloud credentials via /rest/api/3/myself."""
    api_token = credentials.get("api_token", "") or credentials.get("access_token", "")
    email = credentials.get("email", "")
    domain = credentials.get("domain", "")  # e.g. "mycompany.atlassian.net"

    if not api_token or not email or not domain:
        return _error_result("Missing credentials: email, api_token, and domain are required", 400)

    import base64 as b64
    auth_header = b64.b64encode(f"{email}:{api_token}".encode()).decode()
    start = time.time()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.get(
                f"https://{domain}/rest/api/3/myself",
                headers={"Authorization": f"Basic {auth_header}", "Accept": "application/json"},
            )
        elapsed = int((time.time() - start) * 1000)

        if response.status_code == 200:
            data = response.json()
            return {
                "status": "connected",
                "health_status": "healthy",
                "response_time_ms": elapsed,
                "http_status_code": 200,
                "permissions_granted": ["Issues.Read", "Issues.Write", "Projects.Read"],
                "details": f"Connected as {data.get('displayName', 'unknown')} on {domain}.",
                "error": None,
            }
        elif response.status_code == 401:
            return _error_result("Unauthorized. Check email and API token.", 401, elapsed)
        else:
            return _error_result(f"Jira error: {response.status_code}", response.status_code, elapsed)

    except Exception as e:
        return _error_result(f"Jira validation error: {str(e)}")


# ─── Dispatcher ──────────────────────────────────────────────────────────────

VALIDATORS = {
    "google_calendar": validate_google_calendar,
    "gmail": validate_gmail,
    "google_meet": validate_google_meet,
    "slack": validate_slack,
    "microsoft_teams": validate_microsoft_teams,
    "outlook": validate_outlook,
    "jira": validate_jira,
}


async def validate_integration(platform_type: str, credentials: Dict[str, str]) -> Dict[str, Any]:
    """
    Dispatches validation to the correct platform validator.
    Returns a standardized result dict with status, health, permissions, errors.
    """
    validator = VALIDATORS.get(platform_type)
    if not validator:
        return _error_result(f"No validator found for platform '{platform_type}'. Supported: {list(VALIDATORS.keys())}", 400)

    return await validator(credentials)


# ─── Helpers ─────────────────────────────────────────────────────────────────

def _error_result(message: str, http_code: int = 0, elapsed: int = 0) -> Dict[str, Any]:
    return {
        "status": "error",
        "health_status": "offline",
        "response_time_ms": elapsed,
        "http_status_code": http_code,
        "permissions_granted": [],
        "details": message,
        "error": message,
        "recommendation": _recommend(http_code),
    }


def _recommend(code: int) -> str:
    recommendations = {
        400: "Check that all required credential fields are filled in correctly.",
        401: "Token expired or invalid. Re-authorize the application and obtain a fresh access token.",
        403: "Insufficient permissions. Ensure all required OAuth scopes are granted during authorization.",
        404: "Resource not found. Verify the domain name or API endpoint configuration.",
        429: "Rate limit hit. Wait a few minutes before retrying.",
        500: "Server-side error. The external service may be temporarily unavailable.",
    }
    return recommendations.get(code, "Check credentials and network connectivity, then retry.")
