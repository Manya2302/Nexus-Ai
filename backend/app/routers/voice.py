import os
import shutil
import random
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session
from typing import Optional

from ..database import get_db
from ..models import User, Conversation
from ..routers.auth import get_current_user
from ..agents.chief_of_staff import ChiefOfStaff
from ..schemas import CommandExecutionResponse

router = APIRouter(prefix="/voice", tags=["Voice Speech-to-Text"])
chief_agent = ChiefOfStaff()

UPLOAD_DIR = "./audio_uploads"
os.makedirs(UPLOAD_DIR, exist_ok=True)

# Predefined commands for simulation fallbacks
SIMULATED_TRANSCRIPTS = [
    "Schedule a leadership meeting next Tuesday.",
    "Prepare next week's status report.",
    "Analyze team progress and identify current risks.",
    "Create tasks for the engineering team and notify them.",
    "Schedule a product review meeting next week."
]

@router.post("/stt", response_model=CommandExecutionResponse)
async def speech_to_text_and_execute(
    file: UploadFile = File(...),
    prompt_hint: Optional[str] = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    """
    Accepts an audio file upload, transcribes it using Whisper/fallback models,
    and runs the Chief of Staff agent to execute the resulting command.
    """
    # Save the file locally
    file_ext = os.path.splitext(file.filename)[1] or ".wav"
    temp_filename = f"user_{current_user.id}_{int(random.random() * 100000)}{file_ext}"
    temp_path = os.path.join(UPLOAD_DIR, temp_filename)
    
    try:
        with open(temp_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Failed to save voice upload: {e}")

    # Speech to text processing block
    transcribed_text = ""
    
    # 1. Check if user provided a text hint (e.g. browser transcribed it already and sent audio)
    if prompt_hint and prompt_hint.strip():
        transcribed_text = prompt_hint
    else:
        try:
            import whisper
            model = whisper.load_model("base")
            result = model.transcribe(temp_path)
            transcribed_text = result.get("text", "")
        except Exception as e:
            # Whisper not available, and no browser transcription hint provided
            raise HTTPException(
                status_code=400,
                detail="Voice transcription failed. Web Speech recognition did not capture any text, and Whisper is not installed on the server. Please speak clearly or type your command."
            )

    if not transcribed_text.strip():
        raise HTTPException(
            status_code=400,
            detail="No speech detected. Please speak clearly or type your command."
        )

    # Run the Chief of Staff execution pipeline
    result = await chief_agent.execute(transcribed_text, current_user.id, db)
    
    # Link audio file to the conversation log in the database
    # Let's find the user's latest conversation message and attach the audio path
    try:
        latest_convo = db.query(Conversation).filter(
            Conversation.user_id == current_user.id, 
            Conversation.sender == "user"
        ).order_by(Conversation.timestamp.desc()).first()
        if latest_convo:
            latest_convo.audio_path = temp_path
            db.commit()
    except Exception as e:
        print(f"Could not attach audio path to conversation: {e}")
        
    return result
