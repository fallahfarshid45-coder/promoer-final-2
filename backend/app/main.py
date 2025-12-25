from fastapi import FastAPI, Depends, HTTPException, status, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from models import init_db, SessionLocal, Promoter, Report, Task, Notification, LocationHistory
from auth import authenticate_user, create_access_token, get_password_hash, get_current_user, get_db
import os
import shutil
import uuid
import base64
from sheets_client import SheetsClient
from dotenv import load_dotenv
import logging
import traceback
import re
from urllib.parse import urlparse, parse_qs
from typing import Optional, List
import io
from datetime import datetime, timedelta
import sys

# Add ai_tools to path
sys.path.append(os.path.join(os.path.dirname(__file__), '..', '..', 'ai_tools'))
from voice_to_text import analyze_voice

logger = logging.getLogger("uvicorn.error")

load_dotenv()

init_db()

# Create uploads directory if not exists
os.makedirs("uploads", exist_ok=True)


app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # برای تست - در پروداکشن محدود کن
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.mount("/uploads", StaticFiles(directory="uploads"), name="uploads")


def extract_coordinates_from_location(location_str: str):
    """Try to extract latitude/longitude floats from a location string."""
    if not location_str:
        return None, None
    try:
        # Handle Google Maps style URLs with ?q=
        parsed = urlparse(location_str)
        if parsed.query:
            query = parse_qs(parsed.query)
            q_param = query.get('q')
            if q_param:
                coords = q_param[0].split(',')
                if len(coords) >= 2:
                    return float(coords[0]), float(coords[1])
        # Handle @lat,long inside URL path
        match = re.search(r'@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)', location_str)
        if match:
            return float(match.group(1)), float(match.group(2))
        # Handle plain "lat,long"
        parts = location_str.split(',')
        if len(parts) >= 2:
            return float(parts[0]), float(parts[1])
    except Exception:
        return None, None
    return None, None

@app.post("/upload/image")
async def upload_image(file: UploadFile = File(...)):
    try:
        file_extension = file.filename.split(".")[-1]
        file_name = f"{uuid.uuid4()}.{file_extension}"
        file_path = f"uploads/{file_name}"
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        return {"url": f"https://api.promoter.thevuteam.com/uploads/{file_name}"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/upload/voice")
async def upload_voice(file: UploadFile = File(...)):
    """Upload voice recording for AI processing"""
    try:
        # Get file extension or default to webm
        file_extension = file.filename.split(".")[-1] if "." in file.filename else "webm"
        file_name = f"voice_{uuid.uuid4()}.{file_extension}"
        file_path = f"uploads/{file_name}"
        
        with open(file_path, "wb") as buffer:
            shutil.copyfileobj(file.file, buffer)
            
        return {
            "ok": True,
            "url": f"https://api.promoter.thevuteam.com/uploads/{file_name}",
            "filename": file_name
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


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


@app.post("/ai/analyze-voice", response_model=VoiceAnalysisResponse)
async def analyze_voice_file(file: UploadFile = File(...)):
    """
    Analyze voice recording from uploaded file.
    Test with curl:
    curl -X POST "https://api.promoter.thevuteam.com/ai/analyze-voice" -F "file=@voice.webm"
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
        logger.error(f"Error analyzing voice file: {e}")
        raise HTTPException(status_code=500, detail=f"Error analyzing voice: {str(e)}")


@app.get("/")
def read_root():
    return {"status": "ok", "message": "Backend is running"}



# Load envs
SERVICE_ACCOUNT_JSON_PATH = os.getenv("SERVICE_ACCOUNT_JSON_PATH", "/secrets/sa.json")
SPREADSHEET_ID = os.getenv("SPREADSHEET_ID")
SHEET_NAME = os.getenv("SHEET_NAME", "Sheet1")

sheets_client = None
if SPREADSHEET_ID:
    try:
        sheets_client = SheetsClient(SERVICE_ACCOUNT_JSON_PATH, SPREADSHEET_ID, SHEET_NAME)
    except Exception as e:
        pass

class LoginIn(BaseModel):
    username: str
    password: str
    full_name: str | None = None
    phone_number: str | None = None
    team_name: str | None = None

class UserProfile(BaseModel):
    username: str
    full_name: str | None = None
    role: str | None = None
    phone_number: str | None = None
    profile_picture: str | None = None
    team_name: str | None = None
    is_admin: bool = False
    last_latitude: float | None = None
    last_longitude: float | None = None
    last_location_time: str | None = None
    last_seen: str | None = None

class UserUpdate(BaseModel):
    full_name: str | None = None
    role: str | None = None
    phone_number: str | None = None
    profile_picture: str | None = None
    team_name: str | None = None

class FormIn(BaseModel):
    # Header fields
    date: str
    team_name: str
    promoter_name: str
    supervisor_name: str
    
    # Row fields
    online_shop_status: str | None = None
    row_number: str
    time: str
    location: str
    address_floor: str
    store_name: str
    business_type: str
    seller_number: str
    online_shop_experience: str
    seller_role: str
    discount_amount: str
    transaction_amount: str
    note: str | None = None
    images: List[str] | None = None  # لیست URL تصاویر

@app.post("/auth/register")
def register(data: LoginIn):
    try:
        print("REGISTER DATA:", data)
        db = SessionLocal()
        if db.query(Promoter).filter(Promoter.username==data.username).first():
            db.close()
            print("ERROR: username exists")
            raise HTTPException(status_code=400, detail="username exists")
        if not data.username or not data.password:
            db.close()
            print("ERROR: username and password required")
            raise HTTPException(status_code=400, detail="username and password required")
        hashed = get_password_hash(data.password)
        user = Promoter(
            username=data.username,
            hashed_password=hashed,
            full_name=data.full_name if data.full_name is not None else None,
            phone_number=data.phone_number if data.phone_number is not None else None,
            team_name=data.team_name if data.team_name is not None else None
        )
        db.add(user)
        db.commit()
        db.close()
        print("REGISTER SUCCESS")
        return {"ok": True}
    except Exception as e:
        import traceback
        traceback.print_exc()
        print("REGISTER ERROR:", str(e))
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/auth/login")
def login(data: LoginIn):
    try:
        db = SessionLocal()
        user = authenticate_user(db, data.username, data.password)
        db.close()
        if not user:
            raise HTTPException(status_code=401, detail="invalid credentials")
        
        token = create_access_token({"sub": user.username})
        return {"access_token": token, "token_type": "bearer"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/auth/me", response_model=UserProfile)
def get_me(user: Promoter = Depends(get_current_user)):
    return UserProfile(
        username=user.username,
        full_name=user.full_name,
        role=user.role,
        phone_number=user.phone_number,
        profile_picture=user.profile_picture,
        team_name=user.team_name,
        is_admin=user.is_admin,
        last_latitude=user.last_latitude,
        last_longitude=user.last_longitude,
        last_location_time=user.last_location_time.isoformat() if user.last_location_time else None,
        last_seen=user.last_seen.isoformat() if user.last_seen else None
    )

@app.put("/auth/me", response_model=UserProfile)
def update_me(data: UserUpdate, user: Promoter = Depends(get_current_user)):
    db = SessionLocal()
    try:
        db_user = db.query(Promoter).filter(Promoter.id == user.id).first()
        if data.full_name is not None:
            db_user.full_name = data.full_name
        if data.role is not None:
            db_user.role = data.role
        if data.phone_number is not None:
            db_user.phone_number = data.phone_number
        if data.profile_picture is not None:
            db_user.profile_picture = data.profile_picture
        if data.team_name is not None:
            db_user.team_name = data.team_name
        db.commit()
        db.refresh(db_user)
        return UserProfile(
            username=db_user.username,
            full_name=db_user.full_name,
            role=db_user.role,
            phone_number=db_user.phone_number,
            profile_picture=db_user.profile_picture,
            team_name=db_user.team_name,
            is_admin=db_user.is_admin,
            last_latitude=db_user.last_latitude,
            last_longitude=db_user.last_longitude,
            last_location_time=db_user.last_location_time.isoformat() if db_user.last_location_time else None,
            last_seen=db_user.last_seen.isoformat() if db_user.last_seen else None
        )
    finally:
        db.close()

@app.post("/forms/submit")
def submit_form(form: FormIn, user: Promoter = Depends(get_current_user)):
    print("SUBMIT FORM CALLED")
    import sys
    sys.stdout.flush()
    try:
        print("IN TRY BLOCK")  # اضافه کن
        # if not sheets_client:
        #     print("Sheets client not initialized!")
        #     raise HTTPException(status_code=500, detail="Sheets client not initialized. Check server logs.")

        # مقدار team_name را از user بگیرید

        team_name = user.team_name
        seller_number = user.phone_number

        row = [
            form.date,
            team_name,  # مقدار خودکار از ثبت‌نام
            form.promoter_name,
            form.supervisor_name,
            form.row_number,
            form.time,
            form.location,
            form.address_floor,
            form.store_name,
            form.business_type,
            seller_number,  # مقدار خودکار از ثبت‌نام
            form.online_shop_experience,
            form.seller_role,
            form.discount_amount,
            form.transaction_amount,
            form.note,
            form.online_shop_status,
            user.username # Adding logged in username as extra info
        ]

        print("BEFORE SHEET APPEND")
        # sheets_client.append_row(row)
        print("AFTER SHEET APPEND")

        db = SessionLocal()
        db_report = Report(
            promoter_id=user.id,
            date=form.date,
            team_name=team_name,  # مقدار خودکار از ثبت‌نام
            promoter_name=form.promoter_name,
            supervisor_name=form.supervisor_name,
            row_number=form.row_number,
            time=form.time,
            location=form.location,
            address_floor=form.address_floor,
            store_name=form.store_name,
            business_type=form.business_type,
            seller_number=seller_number,  # مقدار خودکار از ثبت‌نام
            online_shop_experience=form.online_shop_experience,
            seller_role=form.seller_role,
            discount_amount=form.discount_amount,
            transaction_amount=form.transaction_amount,
            note=form.note,
            online_shop_status=form.online_shop_status,
            images=form.images
        )
        db.add(db_report)
        lat, lng = extract_coordinates_from_location(form.location)
        if lat is not None and lng is not None:
            promoter_record = db.query(Promoter).filter(Promoter.id == user.id).first()
            if promoter_record:
                promoter_record.last_latitude = lat
                promoter_record.last_longitude = lng
                promoter_record.last_location_time = datetime.utcnow()
                promoter_record.last_seen = datetime.utcnow()
        db.commit()
        db.close()

    except Exception as e:
        import traceback
        print("EXCEPTION OCCURRED:", e)
        print(traceback.format_exc())
        sys.stdout.flush()
        logger.error(traceback.format_exc())
        raise HTTPException(status_code=500, detail=f"Error: {str(e)}")

    return {"ok": True, "written": row}

@app.get("/forms/history")
def get_history(user: Promoter = Depends(get_current_user)):
    db = SessionLocal()
    reports = db.query(Report).filter(Report.promoter_id == user.id).order_by(Report.id.desc()).all()
    db.close()
    return reports

@app.put("/forms/update/{form_id}")
def update_form(form_id: int, form: FormIn, user: Promoter = Depends(get_current_user)):
    db = SessionLocal()
    try:
        report = db.query(Report).filter(Report.id == form_id).first()
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
        
        # Check permission (only owner or admin can update)
        if report.promoter_id != user.id and not user.is_admin:
             raise HTTPException(status_code=403, detail="Not authorized to update this report")

        # Update fields
        report.date = form.date
        report.team_name = form.team_name
        report.promoter_name = form.promoter_name
        report.supervisor_name = form.supervisor_name
        report.online_shop_status = form.online_shop_status
        report.row_number = form.row_number
        report.time = form.time
        report.location = form.location
        report.address_floor = form.address_floor
        report.store_name = form.store_name
        report.business_type = form.business_type
        report.seller_number = form.seller_number
        report.online_shop_experience = form.online_shop_experience
        report.seller_role = form.seller_role
        report.discount_amount = form.discount_amount
        report.transaction_amount = form.transaction_amount
        report.note = form.note
        if form.images is not None:
            report.images = form.images
            
        db.commit()
        db.refresh(report)
        return {"ok": True, "message": "Report updated successfully"}
    except HTTPException as he:
        raise he
    except Exception as e:
        print(f"Error updating report {form_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Error updating report: {str(e)}")
    finally:
        db.close()

@app.delete("/forms/delete/{form_id}")
def delete_form(form_id: int, user: Promoter = Depends(get_current_user)):
    db = SessionLocal()
    try:
        report = db.query(Report).filter(Report.id == form_id).first()
        if not report:
            raise HTTPException(status_code=404, detail="Report not found")
            
        # Check permission (only owner or admin can delete)
        if report.promoter_id != user.id and not user.is_admin:
             raise HTTPException(status_code=403, detail="Not authorized to delete this report")
             
        db.delete(report)
        db.commit()
        return {"ok": True, "message": "Report deleted successfully"}
    except HTTPException as he:
        raise he
    except Exception as e:
        print(f"Error deleting report {form_id}: {e}")
        raise HTTPException(status_code=500, detail=f"Error deleting report: {str(e)}")
    finally:
        db.close()

class LocationUpdate(BaseModel):
    latitude: float
    longitude: float

@app.post("/promoter/location")
def update_location(loc: LocationUpdate, user: Promoter = Depends(get_current_user)):
    """Update promoter's live location and save to history"""
    db = SessionLocal()
    try:
        user_db = db.query(Promoter).filter(Promoter.id == user.id).first()
        if user_db:
            user_db.last_latitude = loc.latitude
            user_db.last_longitude = loc.longitude
            user_db.last_location_time = datetime.utcnow()
            user_db.last_seen = datetime.utcnow()
            
            # Save to location history (every 5 minutes max)
            last_history = db.query(LocationHistory).filter(
                LocationHistory.promoter_id == user.id
            ).order_by(LocationHistory.timestamp.desc()).first()
            
            should_save = True
            if last_history:
                time_diff = (datetime.utcnow() - last_history.timestamp).total_seconds()
                if time_diff < 300:  # 5 minutes
                    should_save = False
            
            if should_save:
                history = LocationHistory(
                    promoter_id=user.id,
                    latitude=loc.latitude,
                    longitude=loc.longitude
                )
                db.add(history)
            
            db.commit()
        return {"ok": True}
    finally:
        db.close()


# ==================== HELPER FUNCTION FOR ADMIN CHECK ====================
def get_admin_user(user: Promoter = Depends(get_current_user)):
    """Check if current user is admin"""
    if not user.is_admin:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

# ==================== LOCATION & HEARTBEAT ENDPOINTS ====================

from datetime import datetime, timedelta

class LocationUpdate(BaseModel):
    latitude: float
    longitude: float

@app.post("/location/update")
def update_location(data: LocationUpdate, user: Promoter = Depends(get_current_user)):
    """Update promoter's location and last_seen timestamp"""
    db = SessionLocal()
    try:
        db_user = db.query(Promoter).filter(Promoter.id == user.id).first()
        db_user.last_latitude = data.latitude
        db_user.last_longitude = data.longitude
        db_user.last_location_time = datetime.utcnow()
        db_user.last_seen = datetime.utcnow()
        db.commit()
        return {"ok": True}
    finally:
        db.close()

@app.post("/heartbeat")
def heartbeat(user: Promoter = Depends(get_current_user)):
    """Update last_seen timestamp (called periodically to show online status)"""
    db = SessionLocal()
    try:
        db_user = db.query(Promoter).filter(Promoter.id == user.id).first()
        db_user.last_seen = datetime.utcnow()
        db.commit()
        return {"ok": True, "timestamp": datetime.utcnow().isoformat()}
    finally:
        db.close()

class PromoterLocationOut(BaseModel):
    id: int
    username: str
    full_name: str | None = None
    team_name: str | None = None
    phone_number: str | None = None
    last_latitude: float | None = None
    last_longitude: float | None = None
    last_location_time: str | None = None
    last_seen: str | None = None
    is_online: bool = False

    class Config:
        from_attributes = True

@app.get("/admin/promoters/locations", response_model=list[PromoterLocationOut])
def admin_get_promoters_locations(admin: Promoter = Depends(get_admin_user)):
    """Get all promoters with their locations and online status (admin only)"""
    db = SessionLocal()
    try:
        promoters = db.query(Promoter).filter(Promoter.is_admin == False).all()
        result = []
        now = datetime.utcnow()
        
        for p in promoters:
            # Consider online if last_seen within 5 minutes
            is_online = False
            if p.last_seen:
                time_diff = (now - p.last_seen).total_seconds()
                is_online = time_diff < 300  # 5 minutes
            
            result.append({
                "id": p.id,
                "username": p.username,
                "full_name": p.full_name,
                "team_name": p.team_name,
                "phone_number": p.phone_number,
                "last_latitude": p.last_latitude,
                "last_longitude": p.last_longitude,
                "last_location_time": p.last_location_time.isoformat() if p.last_location_time else None,
                "last_seen": p.last_seen.isoformat() if p.last_seen else None,
                "is_online": is_online
            })
        
        return result
    finally:
        db.close()

class AdminUserUpdate(BaseModel):
    full_name: str | None = None
    role: str | None = None
    phone_number: str | None = None
    team_name: str | None = None
    is_admin: bool | None = None

class PromoterOut(BaseModel):
    id: int
    username: str
    full_name: str | None = None
    role: str | None = None
    phone_number: str | None = None
    team_name: str | None = None
    is_admin: bool = False
    last_latitude: float | None = None
    last_longitude: float | None = None
    last_location_time: str | None = None
    last_seen: str | None = None

    class Config:
        from_attributes = True

@app.get("/admin/promoters", response_model=list[PromoterOut])
def admin_get_all_promoters(admin: Promoter = Depends(get_admin_user)):
    """Get all promoters (admin only)"""
    db = SessionLocal()
    try:
        promoters = db.query(Promoter).all()
        result = []
        for p in promoters:
            result.append(PromoterOut(
                id=p.id,
                username=p.username,
                full_name=p.full_name,
                role=p.role,
                phone_number=p.phone_number,
                team_name=p.team_name,
                is_admin=p.is_admin,
                last_latitude=p.last_latitude,
                last_longitude=p.last_longitude,
                last_location_time=p.last_location_time.isoformat() if p.last_location_time else None,
                last_seen=p.last_seen.isoformat() if p.last_seen else None
            ))
        return result
    finally:
        db.close()

@app.get("/admin/promoters/{promoter_id}", response_model=PromoterOut)
def admin_get_promoter(promoter_id: int, admin: Promoter = Depends(get_admin_user)):
    """Get single promoter by ID (admin only)"""
    db = SessionLocal()
    try:
        p = db.query(Promoter).filter(Promoter.id == promoter_id).first()
        if not p:
            raise HTTPException(status_code=404, detail="Promoter not found")
        return PromoterOut(
            id=p.id,
            username=p.username,
            full_name=p.full_name,
            role=p.role,
            phone_number=p.phone_number,
            team_name=p.team_name,
            is_admin=p.is_admin,
            last_latitude=p.last_latitude,
            last_longitude=p.last_longitude,
            last_location_time=p.last_location_time.isoformat() if p.last_location_time else None,
            last_seen=p.last_seen.isoformat() if p.last_seen else None
        )
    finally:
        db.close()

@app.put("/admin/promoters/{promoter_id}", response_model=PromoterOut)
def admin_update_promoter(promoter_id: int, data: AdminUserUpdate, admin: Promoter = Depends(get_admin_user)):
    """Update promoter (admin only)"""
    db = SessionLocal()
    try:
        p = db.query(Promoter).filter(Promoter.id == promoter_id).first()
        if not p:
            raise HTTPException(status_code=404, detail="Promoter not found")
        
        if data.full_name is not None:
            p.full_name = data.full_name
        if data.role is not None:
            p.role = data.role
        if data.phone_number is not None:
            p.phone_number = data.phone_number
        if data.team_name is not None:
            p.team_name = data.team_name
        if data.is_admin is not None:
            p.is_admin = data.is_admin
            
        db.commit()
        db.refresh(p)
        return PromoterOut(
            id=p.id,
            username=p.username,
            full_name=p.full_name,
            role=p.role,
            phone_number=p.phone_number,
            team_name=p.team_name,
            is_admin=p.is_admin,
            last_latitude=p.last_latitude,
            last_longitude=p.last_longitude,
            last_location_time=p.last_location_time.isoformat() if p.last_location_time else None,
            last_seen=p.last_seen.isoformat() if p.last_seen else None
        )
    finally:
        db.close()

@app.delete("/admin/promoters/{promoter_id}")
def admin_delete_promoter(promoter_id: int, admin: Promoter = Depends(get_admin_user)):
    """Delete promoter (admin only)"""
    db = SessionLocal()
    try:
        promoter = db.query(Promoter).filter(Promoter.id == promoter_id).first()
        if not promoter:
            raise HTTPException(status_code=404, detail="Promoter not found")
        if promoter.id == admin.id:
            raise HTTPException(status_code=400, detail="Cannot delete yourself")
        
        # Delete related reports first
        db.query(Report).filter(Report.promoter_id == promoter_id).delete()
        db.delete(promoter)
        db.commit()
        return {"ok": True, "message": "Promoter deleted"}
    finally:
        db.close()

@app.get("/admin/reports")
def admin_get_all_reports(admin: Promoter = Depends(get_admin_user)):
    """Get all reports from all promoters (admin only)"""
    db = SessionLocal()
    try:
        reports = db.query(Report).order_by(Report.id.desc()).all()
        # Add promoter info to each report
        result = []
        for report in reports:
            report_dict = {
                "id": report.id,
                "promoter_id": report.promoter_id,
                "date": report.date,
                "team_name": report.team_name,
                "promoter_name": report.promoter_name,
                "supervisor_name": report.supervisor_name,
                "store_name": report.store_name,
                "location": report.location,
                "transaction_amount": report.transaction_amount,
                "note": report.note,
                "promoter_username": report.owner.username if report.owner else None
            }
            result.append(report_dict)
        return result
    finally:
        db.close()

@app.get("/admin/stats")
def admin_get_stats(admin: Promoter = Depends(get_admin_user)):
    """Get dashboard statistics (admin only)"""
    db = SessionLocal()
    try:
        total_promoters = db.query(Promoter).count()
        total_reports = db.query(Report).count()
        total_admins = db.query(Promoter).filter(Promoter.is_admin == True).count()
        
        # Get reports per team
        from sqlalchemy import func
        team_stats = db.query(
            Report.team_name,
            func.count(Report.id).label('count')
        ).group_by(Report.team_name).all()
        
        return {
            "total_promoters": total_promoters,
            "total_reports": total_reports,
            "total_admins": total_admins,
            "reports_per_team": {team: count for team, count in team_stats if team}
        }
    finally:
        db.close()

@app.get("/admin/live-locations")
def admin_get_live_locations(admin: Promoter = Depends(get_admin_user)):
    """Get live locations of all promoters (admin only)"""
    db = SessionLocal()
    try:
        promoters = db.query(Promoter).filter(
            Promoter.last_latitude.isnot(None),
            Promoter.last_longitude.isnot(None)
        ).order_by(Promoter.last_seen.desc()).all()

        now = datetime.utcnow()
        online_threshold = now - timedelta(minutes=7)
        today_date = now.date()
        
        result = []
        for p in promoters:
            last_seen_dt = p.last_seen or p.last_location_time
            is_online = False
            was_online_today = False
            if last_seen_dt:
                is_online = last_seen_dt >= online_threshold
                was_online_today = last_seen_dt.date() == today_date

            result.append({
                "id": p.id,
                "username": p.username,
                "full_name": p.full_name,
                "team_name": p.team_name,
                "profile_picture": p.profile_picture,
                "location": f"https://maps.google.com/?q={p.last_latitude},{p.last_longitude}",
                "latitude": p.last_latitude,
                "longitude": p.last_longitude,
                "timestamp": p.last_location_time.isoformat() if p.last_location_time else None,
                "last_seen": last_seen_dt.isoformat() if last_seen_dt else None,
                "is_online": is_online,
                "was_online_today": was_online_today
            })
        return result
    finally:
        db.close()


# ==================== TASK/ASSIGNMENT ENDPOINTS ====================

class TaskCreate(BaseModel):
    title: str
    description: Optional[str] = None
    promoter_id: Optional[int] = None
    team_name: Optional[str] = None
    priority: str = "normal"
    due_date: Optional[str] = None

class TaskUpdate(BaseModel):
    status: Optional[str] = None
    priority: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None

@app.post("/admin/tasks")
def create_task(task: TaskCreate, admin: Promoter = Depends(get_admin_user)):
    """Create a new task (admin only)"""
    db = SessionLocal()
    try:
        due_dt = None
        if task.due_date:
            try:
                due_dt = datetime.fromisoformat(task.due_date.replace('Z', '+00:00'))
            except:
                due_dt = None

        # Normalize optional fields
        normalized_team = None
        if task.team_name:
            stripped = task.team_name.strip()
            if stripped:
                normalized_team = stripped
        
        new_task = Task(
            title=task.title,
            description=task.description,
            promoter_id=task.promoter_id,
            team_name=normalized_team,
            priority=task.priority,
            due_date=due_dt,
            created_by=admin.id
        )
        db.add(new_task)
        db.commit()
        db.refresh(new_task)
        
        # Create notification for assigned user(s)
        if task.promoter_id:
            # Specific promoter
            notif = Notification(
                user_id=task.promoter_id,
                title="وظیفه جدید",
                message=f"وظیفه جدید: {task.title}",
                type="task",
                data=str({"task_id": new_task.id})
            )
            db.add(notif)
            db.commit()
        elif normalized_team:
            # All promoters in the team
            team_promoters = db.query(Promoter).filter(
                Promoter.is_admin == False
            ).all()
            for promoter in team_promoters:
                promoter_team = (promoter.team_name or "").strip()
                if promoter_team != normalized_team:
                    continue
                notif = Notification(
                    user_id=promoter.id,
                    title="وظیفه جدید تیمی",
                    message=f"وظیفه جدید برای تیم {normalized_team}: {task.title}",
                    type="task",
                    data=str({"task_id": new_task.id})
                )
                db.add(notif)
            db.commit()
        else:
            # Task for everyone - notify all non-admin promoters
            all_promoters = db.query(Promoter).filter(Promoter.is_admin == False).all()
            for promoter in all_promoters:
                notif = Notification(
                    user_id=promoter.id,
                    title="وظیفه جدید",
                    message=f"وظیفه جدید: {task.title}",
                    type="task",
                    data=str({"task_id": new_task.id})
                )
                db.add(notif)
            db.commit()
        
        return {"ok": True, "task_id": new_task.id}
    finally:
        db.close()

@app.get("/admin/tasks")
def get_all_tasks(admin: Promoter = Depends(get_admin_user)):
    """Get all tasks (admin only)"""
    db = SessionLocal()
    try:
        tasks = db.query(Task).order_by(Task.created_at.desc()).all()
        result = []
        for t in tasks:
            assignee = None
            if t.promoter_id:
                p = db.query(Promoter).filter(Promoter.id == t.promoter_id).first()
                if p:
                    assignee = {"id": p.id, "username": p.username, "full_name": p.full_name}
            
            result.append({
                "id": t.id,
                "title": t.title,
                "description": t.description,
                "status": t.status,
                "priority": t.priority,
                "team_name": t.team_name,
                "due_date": t.due_date.isoformat() if t.due_date else None,
                "created_at": t.created_at.isoformat() if t.created_at else None,
                "completed_at": t.completed_at.isoformat() if t.completed_at else None,
                "assignee": assignee
            })
        return result
    finally:
        db.close()

@app.get("/tasks/my")
def get_my_tasks(user: Promoter = Depends(get_current_user)):
    """Get tasks assigned to current user"""
    db = SessionLocal()
    try:
        # Build filter conditions
        conditions = [Task.promoter_id == user.id]
        
        # Normalize team name for comparisons
        user_team = (user.team_name or "").strip()
        if user_team:
            conditions.append(Task.team_name == user_team)
        
        # Add global tasks (no specific promoter or team)
        from sqlalchemy import or_, and_
        global_condition = or_(
            and_(Task.promoter_id == None, Task.team_name == None),
            and_(Task.promoter_id == None, Task.team_name == "")
        )
        conditions.append(global_condition)
        
        # Use OR to combine conditions
        tasks = db.query(Task).filter(or_(*conditions)).order_by(Task.created_at.desc()).all()
        
        result = []
        for t in tasks:
            result.append({
                "id": t.id,
                "title": t.title,
                "description": t.description,
                "status": t.status,
                "priority": t.priority,
                "due_date": t.due_date.isoformat() if t.due_date else None,
                "created_at": t.created_at.isoformat() if t.created_at else None
            })
        return result
    finally:
        db.close()

@app.put("/tasks/{task_id}")
def update_task(task_id: int, data: TaskUpdate, user: Promoter = Depends(get_current_user)):
    """Update task status"""
    db = SessionLocal()
    try:
        task = db.query(Task).filter(Task.id == task_id).first()
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        
        if data.status:
            task.status = data.status
            if data.status == "completed":
                task.completed_at = datetime.utcnow()
        if data.priority and user.is_admin:
            task.priority = data.priority
        if data.title and user.is_admin:
            task.title = data.title
        if data.description and user.is_admin:
            task.description = data.description
            
        db.commit()
        return {"ok": True}
    finally:
        db.close()

@app.delete("/admin/tasks/{task_id}")
def delete_task(task_id: int, admin: Promoter = Depends(get_admin_user)):
    """Delete a task (admin only)"""
    db = SessionLocal()
    try:
        task = db.query(Task).filter(Task.id == task_id).first()
        if not task:
            raise HTTPException(status_code=404, detail="Task not found")
        db.delete(task)
        db.commit()
        return {"ok": True}
    finally:
        db.close()


# ==================== NOTIFICATION ENDPOINTS ====================

class NotificationCreate(BaseModel):
    user_id: Optional[int] = None  # null = broadcast to all
    title: str
    message: str
    type: str = "info"

@app.post("/admin/notifications")
def create_notification(notif: NotificationCreate, admin: Promoter = Depends(get_admin_user)):
    """Create notification (admin only)"""
    db = SessionLocal()
    try:
        new_notif = Notification(
            user_id=notif.user_id,
            title=notif.title,
            message=notif.message,
            type=notif.type
        )
        db.add(new_notif)
        db.commit()
        return {"ok": True, "notification_id": new_notif.id}
    finally:
        db.close()

@app.get("/notifications")
def get_my_notifications(user: Promoter = Depends(get_current_user)):
    """Get notifications for current user"""
    db = SessionLocal()
    try:
        notifications = db.query(Notification).filter(
            (Notification.user_id == user.id) | (Notification.user_id == None)
        ).order_by(Notification.created_at.desc()).limit(50).all()
        
        result = []
        for n in notifications:
            result.append({
                "id": n.id,
                "title": n.title,
                "message": n.message,
                "type": n.type,
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat() if n.created_at else None,
                "data": n.data
            })
        return result
    finally:
        db.close()

@app.put("/notifications/{notif_id}/read")
def mark_notification_read(notif_id: int, user: Promoter = Depends(get_current_user)):
    """Mark notification as read"""
    db = SessionLocal()
    try:
        notif = db.query(Notification).filter(Notification.id == notif_id).first()
        if notif:
            notif.is_read = True
            db.commit()
        return {"ok": True}
    finally:
        db.close()

@app.get("/notifications/unread-count")
def get_unread_count(user: Promoter = Depends(get_current_user)):
    """Get count of unread notifications"""
    db = SessionLocal()
    try:
        count = db.query(Notification).filter(
            ((Notification.user_id == user.id) | (Notification.user_id == None)) &
            (Notification.is_read == False)
        ).count()
        return {"count": count}
    finally:
        db.close()


# ==================== LOCATION HISTORY ENDPOINTS ====================

@app.get("/admin/location-history/{promoter_id}")
def get_location_history(promoter_id: int, date: Optional[str] = None, admin: Promoter = Depends(get_admin_user)):
    """Get location history for a promoter (admin only)"""
    db = SessionLocal()
    try:
        query = db.query(LocationHistory).filter(LocationHistory.promoter_id == promoter_id)
        
        if date:
            try:
                target_date = datetime.strptime(date, "%Y-%m-%d").date()
                query = query.filter(
                    LocationHistory.timestamp >= datetime.combine(target_date, datetime.min.time()),
                    LocationHistory.timestamp <= datetime.combine(target_date, datetime.max.time())
                )
            except:
                pass
        
        history = query.order_by(LocationHistory.timestamp.asc()).all()
        
        result = []
        for h in history:
            result.append({
                "id": h.id,
                "latitude": h.latitude,
                "longitude": h.longitude,
                "timestamp": h.timestamp.isoformat() if h.timestamp else None
            })
        return result
    finally:
        db.close()


# ==================== EXCEL EXPORT ENDPOINT ====================

@app.get("/admin/reports/export-excel")
def export_reports_excel(
    team: Optional[str] = None,
    promoter: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    admin: Promoter = Depends(get_admin_user)
):
    """Export reports to Excel file"""
    try:
        import openpyxl
        from openpyxl.styles import Font, Alignment, PatternFill, Border, Side
    except ImportError:
        raise HTTPException(status_code=500, detail="openpyxl not installed")
    
    db = SessionLocal()
    try:
        query = db.query(Report).order_by(Report.id.desc())
        
        if team:
            query = query.filter(Report.team_name == team)
        if promoter:
            query = query.filter(Report.promoter_name == promoter)
        if date_from:
            query = query.filter(Report.date >= date_from)
        if date_to:
            query = query.filter(Report.date <= date_to)
        
        reports = query.all()
        
        # Create Excel workbook
        wb = openpyxl.Workbook()
        ws = wb.active
        ws.title = "گزارش‌ها"
        ws.sheet_view.rightToLeft = True
        
        # Headers
        headers = ["ردیف", "تاریخ", "ساعت", "تیم", "پروموتر", "سوپروایزر", "فروشگاه", 
                   "نوع کسب‌وکار", "شماره فروشنده", "مبلغ تراکنش", "تخفیف", "یادداشت"]
        
        header_fill = PatternFill(start_color="3E3663", end_color="3E3663", fill_type="solid")
        header_font = Font(color="FFFFFF", bold=True, size=11)
        
        for col, header in enumerate(headers, 1):
            cell = ws.cell(row=1, column=col, value=header)
            cell.fill = header_fill
            cell.font = header_font
            cell.alignment = Alignment(horizontal="center", vertical="center")
        
        # Data rows
        for row_idx, report in enumerate(reports, 2):
            ws.cell(row=row_idx, column=1, value=row_idx - 1)
            ws.cell(row=row_idx, column=2, value=report.date)
            ws.cell(row=row_idx, column=3, value=report.time)
            ws.cell(row=row_idx, column=4, value=report.team_name)
            ws.cell(row=row_idx, column=5, value=report.promoter_name)
            ws.cell(row=row_idx, column=6, value=report.supervisor_name)
            ws.cell(row=row_idx, column=7, value=report.store_name)
            ws.cell(row=row_idx, column=8, value=report.business_type)
            ws.cell(row=row_idx, column=9, value=report.seller_number)
            ws.cell(row=row_idx, column=10, value=report.transaction_amount)
            ws.cell(row=row_idx, column=11, value=report.discount_amount)
            ws.cell(row=row_idx, column=12, value=report.note)
        
        # Adjust column widths
        for col in range(1, 13):
            ws.column_dimensions[openpyxl.utils.get_column_letter(col)].width = 15
        
        # Save to bytes
        output = io.BytesIO()
        wb.save(output)
        output.seek(0)
        
        filename = f"reports_{datetime.now().strftime('%Y%m%d_%H%M%S')}.xlsx"
        
        return StreamingResponse(
            output,
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    finally:
        db.close()


# ==================== DASHBOARD ANALYTICS ====================

@app.get("/admin/analytics")
def get_analytics(admin: Promoter = Depends(get_admin_user)):
    """Get advanced analytics for dashboard"""
    db = SessionLocal()
    try:
        from sqlalchemy import func
        
        now = datetime.utcnow()
        today = now.date()
        week_ago = today - timedelta(days=7)
        month_ago = today - timedelta(days=30)
        
        # Daily reports for last 7 days
        daily_reports = []
        for i in range(7):
            date = today - timedelta(days=i)
            date_str = date.strftime("%Y-%m-%d")
            count = db.query(Report).filter(Report.date == date_str).count()
            amount = db.query(func.sum(Report.transaction_amount)).filter(Report.date == date_str).scalar() or 0
            daily_reports.append({
                "date": date_str,
                "count": count,
                "amount": float(amount) if amount else 0
            })
        
        # Reports per team
        team_stats = db.query(
            Report.team_name,
            func.count(Report.id).label('count'),
            func.sum(Report.transaction_amount).label('amount')
        ).group_by(Report.team_name).all()
        
        teams_data = []
        for team, count, amount in team_stats:
            if team:
                teams_data.append({
                    "team": team,
                    "count": count,
                    "amount": float(amount) if amount else 0
                })
        
        # Top promoters
        promoter_stats = db.query(
            Report.promoter_name,
            func.count(Report.id).label('count'),
            func.sum(Report.transaction_amount).label('amount')
        ).group_by(Report.promoter_name).order_by(func.count(Report.id).desc()).limit(10).all()
        
        top_promoters = []
        for name, count, amount in promoter_stats:
            if name:
                top_promoters.append({
                    "name": name,
                    "count": count,
                    "amount": float(amount) if amount else 0
                })
        
        # Online stats
        online_threshold = now - timedelta(minutes=7)
        online_count = db.query(Promoter).filter(
            Promoter.last_seen >= online_threshold,
            Promoter.is_admin == False
        ).count()
        
        today_active = db.query(Promoter).filter(
            Promoter.last_seen >= datetime.combine(today, datetime.min.time()),
            Promoter.is_admin == False
        ).count()
        
        return {
            "daily_reports": list(reversed(daily_reports)),
            "teams_data": teams_data,
            "top_promoters": top_promoters,
            "online_count": online_count,
            "today_active": today_active
        }
    finally:
        db.close()


# ==================== AI ANALYSIS ====================

class AIAnalysisRequest(BaseModel):
    query: str
    include_reports: bool = True
    include_promoters: bool = True
    include_teams: bool = True
    date_from: Optional[str] = None
    date_to: Optional[str] = None

@app.post("/admin/ai-analyze")
def ai_analyze(request: AIAnalysisRequest, admin: Promoter = Depends(get_admin_user)):
    """
    AI Analysis endpoint - Gathers data for AI processing
    TODO: Connect to actual AI service (OpenAI, etc.)
    """
    db = SessionLocal()
    try:
        from sqlalchemy import func
        
        now = datetime.utcnow()
        today = now.date()
        
        # Prepare data context for AI
        context_data = {
            "query": request.query,
            "timestamp": now.isoformat(),
            "summary": {}
        }
        
        # Get report statistics
        if request.include_reports:
            total_reports = db.query(Report).count()
            
            # Filter by date if provided
            reports_query = db.query(Report)
            if request.date_from:
                reports_query = reports_query.filter(Report.date >= request.date_from)
            if request.date_to:
                reports_query = reports_query.filter(Report.date <= request.date_to)
            
            filtered_reports = reports_query.all()
            
            # Helper function to safely convert transaction_amount to float
            def safe_amount(val):
                if val is None:
                    return 0
                try:
                    return float(val)
                except (ValueError, TypeError):
                    return 0
            
            total_amount = sum([safe_amount(r.transaction_amount) for r in filtered_reports])
            
            # Recent 7 days trend
            daily_data = []
            for i in range(7):
                date = today - timedelta(days=i)
                date_str = date.strftime("%Y-%m-%d")
                day_reports = [r for r in filtered_reports if r.date == date_str]
                daily_data.append({
                    "date": date_str,
                    "count": len(day_reports),
                    "amount": sum([safe_amount(r.transaction_amount) for r in day_reports])
                })
            
            context_data["summary"]["reports"] = {
                "total": total_reports,
                "filtered": len(filtered_reports),
                "total_amount": float(total_amount),
                "daily_trend": list(reversed(daily_data))
            }
        
        # Get promoter statistics
        if request.include_promoters:
            total_promoters = db.query(Promoter).filter(Promoter.is_admin == False).count()
            
            # Online count
            online_threshold = now - timedelta(minutes=7)
            online_count = db.query(Promoter).filter(
                Promoter.last_seen >= online_threshold,
                Promoter.is_admin == False
            ).count()
            
            # Top performers
            promoter_stats = db.query(
                Report.promoter_name,
                func.count(Report.id).label('count'),
                func.sum(Report.transaction_amount).label('amount')
            ).group_by(Report.promoter_name).order_by(func.count(Report.id).desc()).limit(5).all()
            
            top_performers = [
                {"name": name, "reports": count, "amount": float(amount) if amount else 0}
                for name, count, amount in promoter_stats if name
            ]
            
            context_data["summary"]["promoters"] = {
                "total": total_promoters,
                "online": online_count,
                "top_performers": top_performers
            }
        
        # Get team statistics
        if request.include_teams:
            team_stats = db.query(
                Report.team_name,
                func.count(Report.id).label('count'),
                func.sum(Report.transaction_amount).label('amount')
            ).group_by(Report.team_name).all()
            
            teams = [
                {"name": team, "reports": count, "amount": float(amount) if amount else 0}
                for team, count, amount in team_stats if team
            ]
            
            context_data["summary"]["teams"] = {
                "count": len(teams),
                "data": teams
            }
        
        # TODO: Send context_data to AI service
        # Example with OpenAI:
        # response = openai.ChatCompletion.create(
        #     model="gpt-4",
        #     messages=[
        #         {"role": "system", "content": "You are an analytics assistant for a promoter management system."},
        #         {"role": "user", "content": f"Based on this data: {json.dumps(context_data['summary'])}, answer: {request.query}"}
        #     ]
        # )
        # ai_response = response.choices[0].message.content
        
        # For now, return placeholder response with the context data
        ai_response = f"""📊 تحلیل درخواستی شما:

سوال: {request.query}

📈 خلاصه داده‌ها:
- تعداد کل گزارش‌ها: {context_data['summary'].get('reports', {}).get('total', 'N/A')}
- مجموع تراکنش‌ها: {context_data['summary'].get('reports', {}).get('total_amount', 0):,.0f} تومان
- تعداد پروموترها: {context_data['summary'].get('promoters', {}).get('total', 'N/A')}
- آنلاین الان: {context_data['summary'].get('promoters', {}).get('online', 0)}
- تعداد تیم‌ها: {context_data['summary'].get('teams', {}).get('count', 'N/A')}

⚠️ توجه: این پاسخ موقت است. برای فعال‌سازی هوش مصنوعی واقعی، API کلید OpenAI یا سرویس AI دیگر را تنظیم کنید.

💡 برای اتصال به AI:
1. کلید API را در فایل .env اضافه کنید
2. کد مربوط به AI را در این endpoint فعال کنید"""
        
        return {
            "ok": True,
            "query": request.query,
            "response": ai_response,
            "context": context_data["summary"],
            "timestamp": now.isoformat()
        }
        
    finally:
        db.close()


# ==================== DATABASE BACKUP ====================

@app.get("/admin/backup")
def backup_database(admin: Promoter = Depends(get_admin_user)):
    """Download database backup"""
    db_path = "./promoters.db"
    if not os.path.exists(db_path):
        raise HTTPException(status_code=404, detail="Database file not found")
    
    backup_name = f"promoters_backup_{datetime.now().strftime('%Y%m%d_%H%M%S')}.db"
    return FileResponse(
        db_path,
        media_type="application/octet-stream",
        filename=backup_name
    )


# ==================== PDF EXPORT ====================

@app.get("/admin/reports/export-pdf")
def export_reports_pdf(
    team: Optional[str] = None,
    promoter: Optional[str] = None,
    date_from: Optional[str] = None,
    date_to: Optional[str] = None,
    admin: Promoter = Depends(get_admin_user)
):
    """Export reports to PDF file"""
    try:
        from reportlab.lib import colors
        from reportlab.lib.pagesizes import A4, landscape
        from reportlab.platypus import SimpleDocTemplate, Table, TableStyle, Paragraph, Spacer
        from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
    except ImportError:
        raise HTTPException(status_code=500, detail="reportlab not installed")
    
    db = SessionLocal()
    try:
        query = db.query(Report).order_by(Report.id.desc())
        
        if team:
            query = query.filter(Report.team_name == team)
        if promoter:
            query = query.filter(Report.promoter_name == promoter)
        if date_from:
            query = query.filter(Report.date >= date_from)
        if date_to:
            query = query.filter(Report.date <= date_to)
        
        reports = query.all()
        
        # Create PDF
        output = io.BytesIO()
        doc = SimpleDocTemplate(output, pagesize=landscape(A4), rightMargin=30, leftMargin=30, topMargin=30, bottomMargin=30)
        
        elements = []
        styles = getSampleStyleSheet()

        # Register Persian-capable font for correct PDF rendering
        font_name = "Helvetica"
        font_path = os.path.join(os.path.dirname(__file__), "fonts", "Vazirmatn-Regular.ttf")
        if os.path.exists(font_path):
            try:
                pdfmetrics.registerFont(TTFont("Vazirmatn", font_path))
                font_name = "Vazirmatn"
            except Exception as font_error:
                print(f"Font registration failed: {font_error}")

        styles['Normal'].fontName = font_name
        styles['Heading1'].fontName = font_name
        
        # Title
        title_style = ParagraphStyle(
            'CustomTitle',
            parent=styles['Heading1'],
            fontSize=18,
            alignment=1,
            spaceAfter=30,
            fontName=font_name
        )
        elements.append(Paragraph("گزارش پروموترها - VU Team", title_style))
        elements.append(Spacer(1, 20))
        
        # Table data
        data = [["ردیف", "تاریخ", "تیم", "پروموتر", "فروشگاه", "مبلغ"]]
        
        for idx, report in enumerate(reports[:100], 1):  # Limit to 100 for PDF
            data.append([
                str(idx),
                report.date or "",
                report.team_name or "",
                report.promoter_name or "",
                report.store_name or "",
                str(report.transaction_amount or "")
            ])
        
        # Create table
        table = Table(data, colWidths=[40, 80, 100, 100, 150, 80])
        table.setStyle(TableStyle([
            ('FONTNAME', (0, 0), (-1, -1), font_name),
            ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor('#3e3663')),
            ('TEXTCOLOR', (0, 0), (-1, 0), colors.whitesmoke),
            ('ALIGN', (0, 0), (-1, -1), 'CENTER'),
            ('FONTSIZE', (0, 0), (-1, 0), 12),
            ('FONTSIZE', (0, 1), (-1, -1), 10),
            ('BOTTOMPADDING', (0, 0), (-1, 0), 12),
            ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor('#f5f7fa')),
            ('TEXTCOLOR', (0, 1), (-1, -1), colors.black),
            ('GRID', (0, 0), (-1, -1), 1, colors.HexColor('#e2e8f0')),
            ('ROWBACKGROUNDS', (0, 1), (-1, -1), [colors.white, colors.HexColor('#f8f9fa')]),
        ]))
        
        elements.append(table)
        
        # Build PDF
        doc.build(elements)
        output.seek(0)
        
        filename = f"reports_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        
        return StreamingResponse(
            output,
            media_type="application/pdf",
            headers={"Content-Disposition": f"attachment; filename={filename}"}
        )
    finally:
        db.close()

@app.get("/admin/charts-data")
def get_charts_data(
    current_user: Promoter = Depends(get_current_user),
    db: Session = Depends(get_db)
):
    if not current_user.is_admin:
        raise HTTPException(status_code=403, detail="Not authorized")

    # در اینجا می‌توانید با استفاده از sqlalchemy داده‌های واقعی را از جدول reports استخراج کنید
    # فعلاً داده‌های نمونه را برمی‌گردانیم تا فرانت‌اند بدون خطا کار کند
    
    return {
        "packageSales": [
            {"name": 'پکیج یک', "value": 66.67, "color": '#f97316', "amount": 450000000},
            {"name": 'پکیج دو', "value": 5.78, "color": '#8b5cf6', "amount": 39000000},
            {"name": 'پکیج سه', "value": 27.55, "color": '#06b6d4', "amount": 186000000},
        ],
        "businessTypeSales": [
            {"name": 'لوازم خانگی', "value": 58.17, "color": '#f97316', "amount": 392000000},
            {"name": 'خدمات و کسب و کار', "value": 0.87, "color": '#22c55e', "amount": 5900000},
            {"name": 'وسایل نقلیه', "value": 6.23, "color": '#3b82f6', "amount": 42000000},
            {"name": 'لوازم شخصی', "value": 17.89, "color": '#a855f7', "amount": 121000000},
            {"name": 'موبایل و تبلت', "value": 3.23, "color": '#ec4899', "amount": 22000000},
            {"name": 'ورزش فرهنگ فراغت', "value": 2.67, "color": '#14b8a6', "amount": 18000000},
            {"name": 'صنعتی اداری تجاری', "value": 8.67, "color": '#eab308', "amount": 58500000},
            {"name": 'لوازم الکترونیکی', "value": 1.78, "color": '#6366f1', "amount": 12000000},
        ],
        "categorySales": [
            {"name": 'لوازم خانگی', "value": 62.89, "color": '#f97316', "amount": 424000000},
            {"name": 'ورزش فرهنگ فراغت', "value": 0.43, "color": '#14b8a6', "amount": 2900000},
            {"name": 'صنعتی اداری تجاری', "value": 26.73, "color": '#eab308', "amount": 180000000},
            {"name": 'موبایل و تبلت', "value": 4.12, "color": '#ec4899', "amount": 28000000},
            {"name": 'لوازم شخصی', "value": 0.81, "color": '#a855f7', "amount": 5500000},
            {"name": 'خدمات و کسب و کار', "value": 3.06, "color": '#22c55e', "amount": 21000000},
            {"name": 'وسایل نقلیه', "value": 1.41, "color": '#3b82f6', "amount": 9500000},
        ],
        "loading": False
    }


