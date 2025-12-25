from fastapi import APIRouter, HTTPException, File, UploadFile
from pydantic import BaseModel
from typing import Optional
import sys
import os
import base64

# Add ai_tools to path
sys.path.append(os.path.join(os.path.dirname(__file__), '..', '..', 'ai_tools'))

from voice_to_text import analyze_voice

router = APIRouter()

class VoiceAnalysisRequest(BaseModel):
    audio_base64: str
    mime_type: Optional[str] = "audio/webm"

class VoiceAnalysisResponse(BaseModel):
    store_name: str = ""
    seller_number: Optional[str] = None
    discount_amount: Optional[str] = None
    online_shop_experience: str = ""
    note: str = ""
    business_type: str = ""
    seller_role: str = ""
    selected_package: str = ""
    transaction_amount: Optional[str] = None
    address_floor: str = ""


@router.post("/ai/analyze-voice", response_model=VoiceAnalysisResponse)
async def analyze_voice_file(file: UploadFile = File(...)):
    """
    Analyze voice recording from uploaded file (for curl/Postman testing).
    curl -X POST "https://api.promoter.thevuteam.com/ai/analyze-voice" -H "Authorization: Bearer TOKEN" -F "file=@voice.webm"
    """
    try:
        # Read file content and convert to base64
        file_content = await file.read()
        audio_base64 = base64.b64encode(file_content).decode('utf-8')
        
        # Determine mime type from filename
        mime_type = "audio/webm"
        if file.filename:
            if file.filename.endswith('.mp3'):
                mime_type = "audio/mp3"
            elif file.filename.endswith('.wav'):
                mime_type = "audio/wav"
            elif file.filename.endswith('.m4a'):
                mime_type = "audio/m4a"
            elif file.filename.endswith('.ogg'):
                mime_type = "audio/ogg"
        
        # Call the voice analysis function
        result = analyze_voice(
            audio_base64=audio_base64,
            mime_type=mime_type
        )
        
        return VoiceAnalysisResponse(**result)
        
    except Exception as e:
        print(f"Error analyzing voice file: {e}")
        raise HTTPException(status_code=500, detail=f"Error analyzing voice: {str(e)}")


@router.post("/api/analyze-voice", response_model=VoiceAnalysisResponse)
async def analyze_voice_endpoint(request: VoiceAnalysisRequest):
    """
    Analyze voice recording and extract shop information.
    """
    try:
        if not request.audio_base64:
            raise HTTPException(status_code=400, detail="No audio data provided")
        
        # Call the voice analysis function
        result = analyze_voice(
            audio_base64=request.audio_base64,
            mime_type=request.mime_type
        )
        
        return VoiceAnalysisResponse(**result)
        
    except FileNotFoundError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        print(f"Error analyzing voice: {e}")
        raise HTTPException(status_code=500, detail=f"Error analyzing voice: {str(e)}")
