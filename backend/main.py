import os
import base64
from typing import Optional
from pydantic import BaseModel, Field
from langchain_core.messages import HumanMessage, SystemMessage
from langchain_google_genai import ChatGoogleGenerativeAI
import google.generativeai as genai
from datetime import datetime, timedelta

# --- Configuration ---
API_KEY = os.getenv("GOOGLE_API_KEY", "AIzaSyBD-G6dxCbs9uDBWkUkh7bRrKA7HNCkVG4")
DEFAULT_MODEL = "gemini-2.5-flash-preview-05-20"  # Updated to Gemini 2.5 Flash
AUDIO_PATH = "ai_tools/voices/voice.m4a"

os.environ["GOOGLE_API_KEY"] = API_KEY
genai.configure(api_key=API_KEY)

# --- Schema ---
class ShopAnalysis(BaseModel):
    # نام‌های اصلی (برای سازگاری با فرانت‌اند)
    store_name: str = Field(default="", description="نام فروشگاه یا مغازه. اگر ذکر نشد، از روی تابلو یا صحبت‌ها استنباط کن.")
    seller_number: Optional[str] = Field(default=None, description="شماره تلفن فروشنده (۱۱ رقم با ۰۹).")
    discount_amount: Optional[str] = Field(default=None, description="درصد تخفیف. دقیقاً یکی از این مقادیر: '0%', '20%', '50%', '70%', '100%'.")
    online_shop_experience: str = Field(default="", description="تجربه فروش آنلاین. دقیقاً یکی از این مقادیر: 'دارد', 'ندارد'.")
    note: str = Field(default="", description="خلاصه نکات مهم و توضیحات اضافی مکالمه.")
    business_type: str = Field(default="", description="دسته بندی کسب و کار. دقیقاً یکی از این مقادیر: 'املاک', 'وسایل نقلیه', 'لوازم خانگی', 'خدمات کسب و کار', 'ورزش فرهنگ فراغت', 'لوازم شخصی', 'صنعتی اداری تجاری', 'موبایل و تبلت و لوازم', 'لوازم الکترونیکی', 'استخدام'.")
    seller_role: str = Field(default="", description="سمت فرد. دقیقاً یکی از این مقادیر: 'صاحب مغازه', 'فروشنده'.")
    selected_package: str = Field(default="", description="پکیج انتخابی. دقیقاً یکی از این مقادیر: 'پکیج شماره 1', 'پکیج شماره 2', 'پکیج شماره 3'.")
    transaction_amount: Optional[str] = Field(default=None, description="مبلغ تراکنش به تومان. فقط عدد بدون واحد (مثلا 200000).")
    address_floor: str = Field(default="", description="آدرس دقیق یا طبقه.")

# --- Core Logic ---
def analyze_voice(file_path: str = None, audio_base64: str = None, mime_type: str = "audio/webm", model: str = DEFAULT_MODEL) -> dict:
    """
    Analyze voice file and extract shop information.
    Can accept either a file path or base64 encoded audio data.
    Returns a dictionary with extracted fields.
    """
    
    if file_path:
        if not os.path.exists(file_path):
            raise FileNotFoundError(f"File not found: {file_path}")
        
        with open(file_path, "rb") as f:
            b64_data = base64.b64encode(f.read()).decode("utf-8")
        
        ext = os.path.splitext(file_path)[1].lower()
        mime_map = {
            ".wav": "audio/wav",
            ".m4a": "audio/m4a",
            ".mp4": "audio/m4a",
            ".webm": "audio/webm",
            ".ogg": "audio/ogg",
            ".oga": "audio/ogg",
            ".mp3": "audio/mp3",
        }
        mime = mime_map.get(ext, "audio/webm")
    elif audio_base64:
        b64_data = audio_base64
        mime = mime_type
    else:
        raise ValueError("Either file_path or audio_base64 must be provided")
    
    # Use a low temperature for deterministic output
    llm = ChatGoogleGenerativeAI(model=model, temperature=0.0).with_structured_output(ShopAnalysis)
    
    system_prompt = """شما یک دستیار هوشمند و دقیق برای تحلیل مکالمات ویزیتوری هستید.
وظیفه شما استخراج دقیق اطلاعات از فایل صوتی مکالمه بین ویزیتور (پروموتر) و صاحب فروشگاه است.

### دستورالعمل‌های مهم:
1. **استنباط هوشمند**: اگر اطلاعاتی مستقیماً گفته نشد اما از سیاق کلام مشخص بود، آن را استخراج کن.
2. **تبدیل اعداد**: تمام اعداد بیان شده به حروف را به رقم تبدیل کن. مبالغ باید به **تومان** باشند.
3. **تشخیص گوینده**: صدای ویزیتور (که سوال می‌پرسد) را از فروشنده (که جواب می‌دهد) تفکیک کن.
4. **انتخاب دقیق گزینه‌ها**: برای فیلدهای چندگزینه‌ای، فقط و فقط یکی از گزینه‌های مجاز را انتخاب کن.

### مقادیر مجاز فیلدها (دقیقاً همین متن‌ها را برگردان):

- **business_type** (نوع کسب و کار):
  - "املاک"
  - "وسایل نقلیه"
  - "لوازم خانگی"
  - "خدمات کسب و کار"
  - "ورزش فرهنگ فراغت"
  - "لوازم شخصی"
  - "صنعتی اداری تجاری"
  - "موبایل و تبلت و لوازم"
  - "لوازم الکترونیکی"
  - "استخدام"

- **online_shop_experience** (تجربه فروش آنلاین):
  - "دارد"
  - "ندارد"

- **seller_role** (سمت فروشنده):
  - "صاحب مغازه"
  - "فروشنده"

- **selected_package** (پکیج انتخابی):
  - "پکیج شماره 1"
  - "پکیج شماره 2"
  - "پکیج شماره 3"

- **discount_amount** (درصد تخفیف):
  - "0%"
  - "20%"
  - "50%"
  - "70%"
  - "100%"

- **transaction_amount**: فقط عدد بدون واحد (مثلا برای دویست هزار تومان بنویس: 200000)

اگر فیلدی در مکالمه اصلاً وجود نداشت، رشته خالی "" برگردان.
"""

    extract_prompt = """لطفاً فایل صوتی را با دقت تحلیل کن و تمام اطلاعات قابل استخراج را برگردان.
تمام تلاشت را بکن تا تمام فیلدها پر شوند.
"""
    
    result = llm.invoke([
        SystemMessage(content=system_prompt),
        HumanMessage(content=[
            {"type": "text", "text": extract_prompt},
            {"type": "media", "mime_type": mime, "data": b64_data}
        ])
    ])
    
    # Convert to dictionary for JSON response
    return result.model_dump()

def select_model() -> str:
    print("[cyan]Fetching models...[/cyan]")
    try:
        models = [m.name.replace('models/', '') for m in genai.list_models() if 'generateContent' in m.supported_generation_methods]
        for i, m in enumerate(models, 1): print(f"[green]{i}. {m}[/green]")
        
        sel = input(f"\nSelect model (default {DEFAULT_MODEL}): ")
        return models[int(sel)-1] if sel.isdigit() and 1 <= int(sel) <= len(models) else DEFAULT_MODEL
    except Exception as e:
        print(f"[yellow]List failed ({e}), using default.[/yellow]")
        return DEFAULT_MODEL

# --- FastAPI Endpoints ---
from fastapi import FastAPI, Depends
from sqlalchemy.orm import Session
from .database import get_db
from .models import Form
from .auth import get_current_user, User

app = FastAPI()

@app.get("/forms/stats")
async def get_form_stats(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Get form submission statistics for current user"""
    try:
        # Get today's date range
        today = datetime.now().date()
        today_start = datetime.combine(today, datetime.min.time())
        today_end = datetime.combine(today, datetime.max.time())
        
        # Get week start (Saturday for Persian calendar, or Monday for Western)
        week_start = today - timedelta(days=today.weekday())
        week_start_dt = datetime.combine(week_start, datetime.min.time())
        
        # Query counts
        today_count = db.query(Form).filter(
            Form.user_id == current_user.id,
            Form.created_at >= today_start,
            Form.created_at <= today_end
        ).count()
        
        week_count = db.query(Form).filter(
            Form.user_id == current_user.id,
            Form.created_at >= week_start_dt
        ).count()
        
        total_count = db.query(Form).filter(
            Form.user_id == current_user.id
        ).count()
        
        return {
            "today": today_count,
            "week": week_count,
            "total": total_count
        }
    except Exception as e:
        # Return zeros on error
        return {
            "today": 0,
            "week": 0,
            "total": 0
        }

# --- Execution ---
if __name__ == "__main__":
    model_name = select_model()
    print(f"[blue]Analyzing {AUDIO_PATH} using {model_name}...[/blue]")
    
    try:
        result = analyze_voice(AUDIO_PATH, model_name)
        print(result.model_dump_json(indent=2))
    except Exception as e:
        print(f"[bold red]Error:[/bold red] {e}")