from sqlalchemy import Column, Integer, String, ForeignKey, Text, Boolean, Float, DateTime, create_engine, JSON
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker, relationship
from datetime import datetime

DATABASE_URL = "sqlite:///./promoters.db"

engine = create_engine(DATABASE_URL, connect_args={"check_same_thread": False})
SessionLocal = sessionmaker(bind=engine)
Base = declarative_base()

class Promoter(Base):
    __tablename__ = "promoters"
    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=True)
    role = Column(String, nullable=True)
    phone_number = Column(String, nullable=True)
    profile_picture = Column(String, nullable=True) # Base64 or URL
    team_name = Column(String, nullable=True)
    is_admin = Column(Boolean, default=False)  # Admin flag
    
    # فیلدهای جدید برای ردیابی موقعیت و وضعیت آنلاین
    last_latitude = Column(Float, nullable=True)
    last_longitude = Column(Float, nullable=True)
    last_location_time = Column(DateTime, nullable=True)
    last_seen = Column(DateTime, nullable=True)
    
    reports = relationship("Report", back_populates="owner")
    tasks = relationship("Task", foreign_keys="[Task.promoter_id]", back_populates="assigned_to")
    notifications = relationship("Notification", back_populates="user")
    location_history = relationship("LocationHistory", back_populates="promoter")

class Report(Base):
    __tablename__ = "reports"
    id = Column(Integer, primary_key=True, index=True)
    promoter_id = Column(Integer, ForeignKey("promoters.id"))
    
    date = Column(String)
    team_name = Column(String)
    promoter_name = Column(String)
    supervisor_name = Column(String)
    online_shop_status = Column(String, nullable=True)
    
    row_number = Column(String)
    time = Column(String)
    location = Column(String)
    address_floor = Column(String)
    store_name = Column(String)
    business_type = Column(String)
    seller_number = Column(String)
    online_shop_experience = Column(String)
    seller_role = Column(String)
    discount_amount = Column(String)
    transaction_amount = Column(String)
    note = Column(Text, nullable=True)
    
    # تصاویر گزارش
    images = Column(JSON, nullable=True)  # لیست URL تصاویر

    owner = relationship("Promoter", back_populates="reports")


class Task(Base):
    """تسک/وظیفه برای پروموترها"""
    __tablename__ = "tasks"
    id = Column(Integer, primary_key=True, index=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    promoter_id = Column(Integer, ForeignKey("promoters.id"), nullable=True)  # null = for all
    team_name = Column(String, nullable=True)  # null = for all teams
    status = Column(String, default="pending")  # pending, in_progress, completed
    priority = Column(String, default="normal")  # low, normal, high, urgent
    due_date = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    completed_at = Column(DateTime, nullable=True)
    created_by = Column(Integer, ForeignKey("promoters.id"))
    
    assigned_to = relationship("Promoter", foreign_keys=[promoter_id], back_populates="tasks")


class Notification(Base):
    """نوتیفیکیشن‌های داخل اپ"""
    __tablename__ = "notifications"
    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("promoters.id"), nullable=True)  # null = broadcast
    title = Column(String, nullable=False)
    message = Column(Text, nullable=False)
    type = Column(String, default="info")  # info, success, warning, error, task
    is_read = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    data = Column(JSON, nullable=True)  # extra data like task_id, report_id, etc.
    
    user = relationship("Promoter", back_populates="notifications")


class LocationHistory(Base):
    """تاریخچه مسیر حرکت پروموترها"""
    __tablename__ = "location_history"
    id = Column(Integer, primary_key=True, index=True)
    promoter_id = Column(Integer, ForeignKey("promoters.id"))
    latitude = Column(Float, nullable=False)
    longitude = Column(Float, nullable=False)
    timestamp = Column(DateTime, default=datetime.utcnow)
    
    promoter = relationship("Promoter", back_populates="location_history")


def init_db():
    Base.metadata.create_all(bind=engine)
