from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List

from ..database import get_db
from ..models import Agent, User
from ..schemas import AgentResponse, AgentStatusUpdate, VoiceCommandRequest, CommandExecutionResponse
from ..routers.auth import get_current_user
from ..agents.chief_of_staff import ChiefOfStaff

router = APIRouter(prefix="/agents", tags=["Agents Registry & Orchestration"])
chief_agent = ChiefOfStaff()

@router.get("/", response_model=List[AgentResponse])
def get_agents(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    """
    Get all agents registered in the platform registry.
    """
    return db.query(Agent).all()

@router.put("/{agent_id}/status", response_model=AgentResponse)
def update_agent_status(
    agent_id: int, 
    status_update: AgentStatusUpdate, 
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Enable or disable an agent in the registry.
    """
    agent = db.query(Agent).filter(Agent.id == agent_id).first()
    if not agent:
        raise HTTPException(status_code=404, detail="Agent not found")
        
    status_str = status_update.status.lower()
    if status_str not in ["active", "inactive"]:
        raise HTTPException(status_code=400, detail="Status must be 'active' or 'inactive'")
        
    agent.status = status_str
    db.commit()
    db.refresh(agent)
    return agent

@router.post("/command", response_model=CommandExecutionResponse)
async def execute_agent_command(
    command_req: VoiceCommandRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Submits a conversational command to the Chief of Staff Agent, triggering
    intent understanding, routing, planning, and memory logging.
    """
    if not command_req.text or not command_req.text.strip():
        raise HTTPException(status_code=400, detail="Command text cannot be empty")
        
    result = await chief_agent.execute(command_req.text, current_user.id, db)
    return result
