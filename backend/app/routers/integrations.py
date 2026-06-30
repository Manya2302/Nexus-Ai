"""
Integration Hub Router
========================
Full CRUD for integration management, credential vault operations,
permission matrix, validation engine, and health monitoring.
"""
import datetime
from typing import List, Optional, Dict, Any
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from pydantic import BaseModel

from ..database import get_db
from ..models import (
    Integration, IntegrationCredential, IntegrationHealth,
    IntegrationPermission, IntegrationAuditLog, User
)
from ..routers.auth import get_current_user
from ..services.credential_vault import encrypt_credential, decrypt_credential, mask_credential, get_key_hint, verify_credential_integrity
from ..services.integration_validator import validate_integration

router = APIRouter(prefix="/integrations", tags=["Integration Hub"])


# ─── Pydantic Schemas ─────────────────────────────────────────────────────────

class IntegrationCreate(BaseModel):
    name: str
    platform_type: str
    category: str
    icon: Optional[str] = "🔗"
    description: Optional[str] = None

class IntegrationResponse(BaseModel):
    id: int
    name: str
    platform_type: str
    category: str
    icon: Optional[str]
    description: Optional[str]
    status: str
    health_status: str
    is_enabled: bool
    last_validated_at: Optional[datetime.datetime]
    validation_error: Optional[str]
    created_at: datetime.datetime
    credential_count: int = 0
    has_credentials: bool = False

    class Config:
        from_attributes = True

class CredentialInput(BaseModel):
    credentials: Dict[str, str]  # {field_name: plain_value}

class PermissionUpdate(BaseModel):
    agent_name: str
    permission_type: str
    is_granted: bool

class PermissionResponse(BaseModel):
    id: int
    agent_name: str
    permission_type: str
    is_granted: bool
    granted_at: Optional[datetime.datetime]

    class Config:
        from_attributes = True

class HealthResponse(BaseModel):
    id: int
    status: str
    response_time_ms: Optional[int]
    http_status_code: Optional[int]
    error_message: Optional[str]
    permissions_granted: Optional[list]
    checked_at: datetime.datetime

    class Config:
        from_attributes = True


# ─── Integration CRUD ─────────────────────────────────────────────────────────

@router.get("/", response_model=List[IntegrationResponse])
def list_integrations(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """List all integrations with connection status."""
    integrations = db.query(Integration).all()
    result = []
    for i in integrations:
        d = IntegrationResponse(
            id=i.id, name=i.name, platform_type=i.platform_type,
            category=i.category, icon=i.icon, description=i.description,
            status=i.status, health_status=i.health_status,
            is_enabled=i.is_enabled, last_validated_at=i.last_validated_at,
            validation_error=i.validation_error, created_at=i.created_at,
            credential_count=len(i.credentials),
            has_credentials=len(i.credentials) > 0,
        )
        result.append(d)
    return result


@router.post("/", response_model=IntegrationResponse, status_code=201)
def create_integration(
    body: IntegrationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Register a new integration in the hub."""
    existing = db.query(Integration).filter(Integration.platform_type == body.platform_type).first()
    if existing:
        raise HTTPException(400, f"Integration '{body.platform_type}' already exists. Use PUT to update.")

    integration = Integration(
        name=body.name,
        platform_type=body.platform_type,
        category=body.category,
        icon=body.icon,
        description=body.description,
    )
    db.add(integration)
    db.commit()
    db.refresh(integration)

    return IntegrationResponse(
        id=integration.id, name=integration.name, platform_type=integration.platform_type,
        category=integration.category, icon=integration.icon, description=integration.description,
        status=integration.status, health_status=integration.health_status,
        is_enabled=integration.is_enabled, last_validated_at=integration.last_validated_at,
        validation_error=integration.validation_error, created_at=integration.created_at,
    )


@router.delete("/{integration_id}", status_code=204)
def delete_integration(
    integration_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Remove an integration and all its credentials."""
    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integration:
        raise HTTPException(404, "Integration not found")
    db.delete(integration)
    db.commit()


@router.put("/{integration_id}/toggle")
def toggle_integration(
    integration_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Enable or disable an integration without changing credentials."""
    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integration:
        raise HTTPException(404, "Integration not found")
    if not integration.status == "connected":
        raise HTTPException(400, "Integration must be validated/connected before enabling.")
    integration.is_enabled = not integration.is_enabled
    integration.updated_at = datetime.datetime.utcnow()
    db.commit()
    return {"is_enabled": integration.is_enabled, "message": f"Integration {'enabled' if integration.is_enabled else 'disabled'}."}


# ─── Credential Vault ─────────────────────────────────────────────────────────

@router.post("/{integration_id}/credentials")
def store_credentials(
    integration_id: int,
    body: CredentialInput,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Encrypt and store credentials for an integration.
    Plain values are encrypted immediately; raw values are never stored.
    """
    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integration:
        raise HTTPException(404, "Integration not found")

    # Remove existing credentials and re-store (rotation)
    db.query(IntegrationCredential).filter(IntegrationCredential.integration_id == integration_id).delete()

    stored = []
    for key, value in body.credentials.items():
        if not value or not value.strip():
            continue
        encrypted = encrypt_credential(value.strip())
        hint = get_key_hint(value.strip())
        cred = IntegrationCredential(
            integration_id=integration_id,
            credential_key=key,
            encrypted_value=encrypted,
            key_hint=hint,
        )
        db.add(cred)
        stored.append({"key": key, "masked": mask_credential(value), "hint": hint})

    integration.updated_at = datetime.datetime.utcnow()
    db.commit()

    return {
        "message": f"Stored {len(stored)} credential(s) securely.",
        "credentials_stored": stored,
        "note": "All values are AES-256 encrypted. Raw values are not stored.",
    }


@router.get("/{integration_id}/credentials")
def get_credentials_masked(
    integration_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Return masked credential display (never reveals decrypted values)."""
    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integration:
        raise HTTPException(404, "Integration not found")

    return [
        {
            "key": c.credential_key,
            "display": f"{'*' * 8}...{c.key_hint}",
            "is_valid": verify_credential_integrity(c.encrypted_value),
            "updated_at": c.updated_at,
        }
        for c in integration.credentials
    ]


# ─── Validation Engine ────────────────────────────────────────────────────────

@router.post("/{integration_id}/validate")
async def validate_credentials(
    integration_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Run a live API test against the integration platform.
    Updates status and health based on results.
    """
    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integration:
        raise HTTPException(404, "Integration not found")

    if not integration.credentials:
        raise HTTPException(400, "No credentials stored. Please add credentials first.")

    # Mark as validating
    integration.status = "validating"
    db.commit()

    # Decrypt credentials transiently
    decrypted = {}
    for cred in integration.credentials:
        try:
            decrypted[cred.credential_key] = decrypt_credential(cred.encrypted_value)
        except Exception:
            pass

    # Run platform-specific validation
    result = await validate_integration(integration.platform_type, decrypted)

    # Update integration status
    integration.status = result["status"]
    integration.health_status = result["health_status"]
    integration.last_validated_at = datetime.datetime.utcnow()
    integration.validation_error = result.get("error") if result["status"] != "connected" else None
    integration.is_enabled = result["status"] == "connected"
    integration.updated_at = datetime.datetime.utcnow()

    # Store health record
    health_record = IntegrationHealth(
        integration_id=integration_id,
        status=result["health_status"],
        response_time_ms=result.get("response_time_ms"),
        http_status_code=result.get("http_status_code"),
        error_message=result.get("error"),
        permissions_granted=result.get("permissions_granted", []),
    )
    db.add(health_record)

    # Log the validation action
    audit = IntegrationAuditLog(
        integration_id=integration_id,
        agent_name="System",
        action="credential_validation",
        platform=integration.name,
        status="success" if result["status"] == "connected" else "failed",
        response_summary={"permissions": result.get("permissions_granted", []), "details": result.get("details")},
        error_message=result.get("error"),
        execution_time_ms=result.get("response_time_ms"),
        is_simulation=False,
    )
    db.add(audit)
    db.commit()

    return {
        "integration_id": integration_id,
        "platform": integration.name,
        **result,
    }


# ─── Permission Matrix ────────────────────────────────────────────────────────

@router.get("/{integration_id}/permissions", response_model=List[PermissionResponse])
def get_permissions(
    integration_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get agent permission assignments for an integration."""
    return db.query(IntegrationPermission).filter(IntegrationPermission.integration_id == integration_id).all()


@router.post("/{integration_id}/permissions")
def update_permission(
    integration_id: int,
    body: PermissionUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Grant or revoke an agent's access to an integration."""
    integration = db.query(Integration).filter(Integration.id == integration_id).first()
    if not integration:
        raise HTTPException(404, "Integration not found")

    perm = db.query(IntegrationPermission).filter(
        IntegrationPermission.integration_id == integration_id,
        IntegrationPermission.agent_name == body.agent_name,
        IntegrationPermission.permission_type == body.permission_type,
    ).first()

    if perm:
        perm.is_granted = body.is_granted
        perm.granted_at = datetime.datetime.utcnow() if body.is_granted else None
        perm.granted_by = current_user.email
    else:
        perm = IntegrationPermission(
            integration_id=integration_id,
            agent_name=body.agent_name,
            permission_type=body.permission_type,
            is_granted=body.is_granted,
            granted_at=datetime.datetime.utcnow() if body.is_granted else None,
            granted_by=current_user.email,
        )
        db.add(perm)

    db.commit()
    return {"message": f"Permission {'granted' if body.is_granted else 'revoked'} for {body.agent_name} on {integration.name}."}


# ─── Health History ───────────────────────────────────────────────────────────

@router.get("/{integration_id}/health", response_model=List[HealthResponse])
def get_health_history(
    integration_id: int,
    limit: int = 20,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """Get the last N health check records for an integration."""
    return (
        db.query(IntegrationHealth)
        .filter(IntegrationHealth.integration_id == integration_id)
        .order_by(IntegrationHealth.checked_at.desc())
        .limit(limit)
        .all()
    )
