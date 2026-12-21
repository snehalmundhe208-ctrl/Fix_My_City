from sqlalchemy import Column, Integer, String, Text, Boolean, ForeignKey, DateTime, Float, UniqueConstraint
from sqlalchemy.orm import relationship
from datetime import datetime, timezone
from database import Base

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    ward = Column(String, default="Ward 12")
    role = Column(String, default="Citizen") # "Citizen" | "Admin"
    points_balance = Column(Integer, default=450)
    must_change_password = Column(Boolean, default=False, nullable=False)
    otp_failed_attempts = Column(Integer, default=0)
    otp_locked_until = Column(DateTime, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

class OtpSession(Base):
    __tablename__ = "otp_sessions"

    id = Column(Integer, primary_key=True, autoincrement=True)
    email = Column(String, index=True, nullable=False)
    otp_code = Column(String, nullable=False)
    expires_at = Column(DateTime, nullable=False)
    is_used = Column(Boolean, default=False)
    attempts = Column(Integer, default=0)
    created_at = Column(DateTime, default=datetime.utcnow)


class LoginAttempt(Base):
    __tablename__ = "login_attempts"

    email = Column(String, primary_key=True, index=True)
    failed_attempts = Column(Integer, default=0)
    locked_until = Column(DateTime, nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow)

class Officer(Base):
    __tablename__ = "officers"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    department = Column(String, nullable=False)
    ward = Column(String, nullable=False)
    phone = Column(String, nullable=False)
    active_cases = Column(Integer, default=0)
    is_active = Column(Boolean, default=True, nullable=False)

    complaints = relationship("Complaint", back_populates="officer")

class Complaint(Base):
    __tablename__ = "complaints"

    id = Column(String, primary_key=True, index=True) # e.g. "CM-8921"
    title = Column(String, nullable=False)
    category = Column(String, nullable=False)
    description = Column(Text, nullable=False)
    location = Column(String, nullable=False)
    latitude = Column(Float, nullable=True)
    longitude = Column(Float, nullable=True)
    ward = Column(String, nullable=False)
    contact = Column(String, nullable=False)
    status = Column(String, default="Submitted") # "Submitted", "Assigned", "In Progress", "Resolved", "Closed"
    urgency = Column(String, default="Medium")
    reported_at = Column(String, default="Recently")
    reported_date = Column(String, default="")
    citizen_name = Column(String, nullable=False)
    citizen_email = Column(String, nullable=False)
    department = Column(String, default="Public Works")
    
    master_id = Column(String, ForeignKey("complaints.id"), nullable=True)
    master = relationship("Complaint", remote_side=[id], back_populates="children")
    children = relationship("Complaint", back_populates="master")

    assigned_officer_id = Column(String, ForeignKey("officers.id"), nullable=True)
    officer = relationship("Officer", back_populates="complaints")

    upvotes = Column(Integer, default=0)
    sla_deadline = Column(String, default="")
    is_breached = Column(Boolean, default=False)
    image_url = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    # Relationships
    timeline_events = relationship("TimelineEvent", back_populates="complaint", cascade="all, delete-orphan")
    updates = relationship("ComplaintUpdate", back_populates="complaint", cascade="all, delete-orphan")
    comments = relationship("Comment", back_populates="complaint", cascade="all, delete-orphan")
    compensation = relationship("CompensationRecord", back_populates="complaint", uselist=False, cascade="all, delete-orphan")
    feedback = relationship("ComplaintFeedback", back_populates="complaint", uselist=False, cascade="all, delete-orphan")

class TimelineEvent(Base):
    __tablename__ = "timeline_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    complaint_id = Column(String, ForeignKey("complaints.id"))
    step = Column(String, nullable=False)
    status = Column(String, default="pending") # "completed", "current", "pending"
    time_str = Column(String, default="")
    description = Column(Text, default="")
    order_idx = Column(Integer, default=0)

    complaint = relationship("Complaint", back_populates="timeline_events")

class ComplaintUpdate(Base):
    __tablename__ = "complaint_updates"

    id = Column(Integer, primary_key=True, autoincrement=True)
    complaint_id = Column(String, ForeignKey("complaints.id"))
    title = Column(String, nullable=False)
    time_str = Column(String, default="Just now")
    icon = Column(String, default="file-text")

    complaint = relationship("Complaint", back_populates="updates")

class Comment(Base):
    __tablename__ = "comments"

    id = Column(String, primary_key=True, index=True)
    complaint_id = Column(String, ForeignKey("complaints.id"))
    user_name = Column(String, nullable=False)
    text = Column(Text, nullable=False)
    time_str = Column(String, default="Just now")
    is_official = Column(Boolean, default=False)
    created_at = Column(DateTime, default=datetime.utcnow)

    complaint = relationship("Complaint", back_populates="comments")

class RewardItem(Base):
    __tablename__ = "reward_items"

    id = Column(String, primary_key=True)
    title = Column(String, nullable=False)
    points = Column(Integer, nullable=False)
    category = Column(String, nullable=False)
    icon = Column(String, default="Gift")
    description = Column(Text, default="")
    code = Column(String, default="")

class ClaimedReward(Base):
    __tablename__ = "claimed_rewards"

    id = Column(String, primary_key=True)
    user_email = Column(String, nullable=False)
    reward_id = Column(String, nullable=False)
    title = Column(String, nullable=False)
    code = Column(String, nullable=False, unique=True)
    points_spent = Column(Integer, nullable=False)
    claimed_at = Column(String, nullable=False)


class RewardTransaction(Base):
    __tablename__ = "reward_transactions"
    __table_args__ = (
        UniqueConstraint("user_id", "idempotency_key", name="uq_reward_tx_user_idempotency"),
        UniqueConstraint("claimed_reward_id", name="uq_reward_tx_claimed_reward"),
    )

    id = Column(String, primary_key=True, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    user_email = Column(String, nullable=False)
    reward_id = Column(String, nullable=False)
    claimed_reward_id = Column(String, ForeignKey("claimed_rewards.id", ondelete="CASCADE"), nullable=False)
    voucher_code = Column(String, nullable=False, unique=True)
    points_deducted = Column(Integer, nullable=False)
    balance_before = Column(Integer, nullable=False)
    balance_after = Column(Integer, nullable=False)
    idempotency_key = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

class CompensationRecord(Base):
    __tablename__ = "compensation_records"
    __table_args__ = (
        UniqueConstraint("complaint_id", name="uq_compensation_complaint_id"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    complaint_id = Column(String, ForeignKey("complaints.id"), nullable=False, unique=True)
    citizen_email = Column(String, nullable=False)
    amount = Column(String, default="₹250")
    comp_type = Column(String, default="Cash DBT Bank Transfer")
    reason = Column(Text, default="SLA turnaround target exceeded")
    date_credited = Column(String, default="")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    complaint = relationship("Complaint", back_populates="compensation")


class ComplaintFeedback(Base):
    __tablename__ = "complaint_feedback"
    __table_args__ = (
        UniqueConstraint("complaint_id", "citizen_id", name="uq_feedback_complaint_citizen"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    complaint_id = Column(String, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False, index=True)
    citizen_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    rating = Column(Integer, nullable=False)
    comment = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc), nullable=False)

    complaint = relationship("Complaint", back_populates="feedback")
    citizen = relationship("User")


class ComplaintUpvote(Base):
    __tablename__ = "complaint_upvotes"
    __table_args__ = (
        UniqueConstraint("user_id", "complaint_id", name="uq_complaint_upvotes_user_complaint"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    complaint_id = Column(String, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime, default=datetime.utcnow)


class TicketCounter(Base):
    __tablename__ = "ticket_counters"

    name = Column(String, primary_key=True)
    last_number = Column(Integer, nullable=False, default=0)


class KnowledgeDoc(Base):
    __tablename__ = "knowledge_docs"

    id = Column(String, primary_key=True)
    doc_type = Column(String, nullable=False)  # "FAQ" | "SLA"
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    tags = Column(String, default="")


class ServiceCategory(Base):
    __tablename__ = "service_categories"

    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    desc = Column(Text, nullable=False)
    icon = Column(String, nullable=False)
    sla_hours = Column(Integer, nullable=False)


class Announcement(Base):
    __tablename__ = "announcements"

    id = Column(String, primary_key=True)
    title = Column(String, nullable=False)
    date = Column(String, nullable=False)
    tag = Column(String, nullable=False)


class Testimonial(Base):
    __tablename__ = "testimonials"

    id = Column(String, primary_key=True)
    name = Column(String, nullable=False)
    locality = Column(String, nullable=False)
    initials = Column(String, nullable=False)
    stars = Column(Integer, default=5)
    quote = Column(Text, nullable=False)


class Notification(Base):
    __tablename__ = "notifications"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    complaint_id = Column(String, ForeignKey("complaints.id", ondelete="SET NULL"), nullable=True)
    event_type = Column(String, nullable=False, default="general")
    title = Column(String, nullable=False, default="Notification")
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    dedup_key = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    user = relationship("User")
    complaint = relationship("Complaint")
