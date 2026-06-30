import base64
import httpx
from typing import Dict, Optional

async def get_zoom_access_token(credentials: Dict[str, str]) -> str:
    """
    Retrieves a Zoom Access Token.
    If 'access_token' is directly provided, returns it.
    Otherwise, uses Server-to-Server OAuth flow if 'account_id', 'client_id', and 'client_secret' are provided.
    """
    # 1. Check if direct access token is present (fallback/testing)
    direct_token = credentials.get("access_token")
    if direct_token and not (credentials.get("client_id") and credentials.get("client_secret")):
        return direct_token

    # 2. Extract Server-to-Server credentials
    account_id = credentials.get("account_id")
    client_id = credentials.get("client_id")
    client_secret = credentials.get("client_secret")

    if not all([account_id, client_id, client_secret]):
        # If we have direct token anyway, return it as a last resort
        if direct_token:
            return direct_token
        raise ValueError("Missing Zoom credentials. Must provide account_id, client_id, and client_secret for Server-to-Server OAuth.")

    # 3. Perform Server-to-Server OAuth exchange
    url = f"https://zoom.us/oauth/token?grant_type=account_credentials&account_id={account_id}"
    
    # Base64 encode client_id:client_secret
    auth_str = f"{client_id}:{client_secret}"
    auth_b64 = base64.b64encode(auth_str.encode("utf-8")).decode("utf-8")
    
    headers = {
        "Authorization": f"Basic {auth_b64}",
        "Content-Type": "application/x-www-form-urlencoded"
    }
    
    async with httpx.AsyncClient(timeout=15.0) as client:
        response = await client.post(url, headers=headers)
        
    if response.status_code == 200:
        data = response.json()
        token = data.get("access_token")
        if token:
            return token
        raise Exception("Zoom token response did not contain access_token.")
    else:
        raise Exception(f"Zoom OAuth token request failed ({response.status_code}): {response.text}")
