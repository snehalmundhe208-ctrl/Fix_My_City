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
    role = Column(String, default="Citizen") # "Citizen" | "Officer" | "Auditor" | "SuperAdmin"
    level_no = Column(Integer, nullable=True)
    department = Column(String, nullable=True)
    points_balance = Column(Integer, default=0)
    leaderboard_opt_in = Column(Boolean, default=False, nullable=False)
    leaderboard_nickname = Column(String, nullable=True)
    active_cosmetic_id = Column(String, nullable=True)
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
    org_id = Column(String, ForeignKey("organizations.id"), default="default", nullable=False, index=True)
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
    org_id = Column(String, ForeignKey("organizations.id"), default="default", nullable=False, index=True)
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

    # Escalation & resolution tracking
    current_level = Column(Integer, default=1, nullable=False)
    level_deadline = Column(DateTime(timezone=True), nullable=True)
    escalation_status = Column(String, default="Active", nullable=False)  # Active | Escalated Outside | Paused
    paused_at = Column(DateTime(timezone=True), nullable=True)
    reminder_sent_level = Column(Integer, default=0, nullable=False)
    after_image_url = Column(String, nullable=True)
    officer_resolve_note = Column(Text, nullable=True)
    resolved_at = Column(DateTime(timezone=True), nullable=True)

    # Relationships
    timeline_events = relationship("TimelineEvent", back_populates="complaint", cascade="all, delete-orphan")
    updates = relationship("ComplaintUpdate", back_populates="complaint", cascade="all, delete-orphan")
    comments = relationship("Comment", back_populates="complaint", cascade="all, delete-orphan")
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
    org_id = Column(String, ForeignKey("organizations.id"), default="default", nullable=False, index=True)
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
    org_id = Column(String, ForeignKey("organizations.id"), default="default", nullable=False, index=True)
    doc_type = Column(String, nullable=False)  # "FAQ" | "SLA"
    title = Column(String, nullable=False)
    content = Column(Text, nullable=False)
    tags = Column(String, default="")


class ServiceCategory(Base):
    __tablename__ = "service_categories"

    id = Column(String, primary_key=True)
    org_id = Column(String, ForeignKey("organizations.id"), default="default", nullable=False, index=True)
    name = Column(String, nullable=False)
    desc = Column(Text, nullable=False)
    icon = Column(String, nullable=False)
    sla_hours = Column(Integer, nullable=False)


class Announcement(Base):
    __tablename__ = "announcements"

    id = Column(String, primary_key=True)
    org_id = Column(String, ForeignKey("organizations.id"), default="default", nullable=False, index=True)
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
    complaint_id = Column(String, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=True, index=True)
    event_type = Column(String, default="general", nullable=False)
    title = Column(String, default="Notification", nullable=False)
    message = Column(Text, nullable=False)
    is_read = Column(Boolean, default=False, nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)


class EscalationLevel(Base):
    __tablename__ = "escalation_levels"
    __table_args__ = (
        UniqueConstraint("org_id", "level_no", name="uq_escalation_level_org_no"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    org_id = Column(String, ForeignKey("organizations.id"), default="default", nullable=False, index=True)
    level_no = Column(Integer, nullable=False, index=True)
    designation = Column(String, nullable=False)
    department = Column(String, nullable=True)
    is_final = Column(Boolean, default=False, nullable=False)


class EscalationSLA(Base):
    __tablename__ = "escalation_sla"
    __table_args__ = (
        UniqueConstraint("org_id", "category", "level_no", name="uq_escalation_sla_org_cat_level"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    org_id = Column(String, ForeignKey("organizations.id"), default="default", nullable=False, index=True)
    category = Column(String, nullable=False, index=True)
    level_no = Column(Integer, nullable=False)
    deadline_hours = Column(Float, nullable=False)


class EscalationHistory(Base):
    __tablename__ = "escalation_history"

    id = Column(Integer, primary_key=True, autoincrement=True)
    complaint_id = Column(String, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False, index=True)
    from_level = Column(Integer, nullable=False)
    to_level = Column(Integer, nullable=False)
    reason = Column(Text, nullable=False)
    triggered_by = Column(String, nullable=False)  # auto | manual | citizen_reopen
    at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)


class EscalationEvent(Base):
    __tablename__ = "escalation_events"

    id = Column(Integer, primary_key=True, autoincrement=True)
    recipient = Column(String, nullable=False)
    event = Column(String, nullable=False)
    complaint_id = Column(String, ForeignKey("complaints.id", ondelete="CASCADE"), nullable=False, index=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)


class EscalationConfig(Base):
    __tablename__ = "escalation_config"

    key = Column(String, primary_key=True)
    value = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)


class ExternalRedressalOption(Base):
    __tablename__ = "external_redressal_options"

    id = Column(Integer, primary_key=True, autoincrement=True)
    title = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    url = Column(String, nullable=False)
    jurisdiction = Column(String, nullable=True)


class Organization(Base):
    __tablename__ = "organizations"

    id = Column(String, primary_key=True, index=True)
    name = Column(String, nullable=False)
    slug = Column(String, unique=True, nullable=False, index=True)
    org_type = Column(String, default="municipal", nullable=False)  # municipal | smart_city | society | college | ngo | gram_panchayat
    invite_code = Column(String, unique=True, nullable=False, index=True)
    is_public = Column(Boolean, default=True, nullable=False)
    requires_approval = Column(Boolean, default=False, nullable=False)
    tracking_only = Column(Boolean, default=False, nullable=False)
    is_active = Column(Boolean, default=True, nullable=False)
    settings_json = Column(Text, default="{}", nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)


class Membership(Base):
    __tablename__ = "memberships"
    __table_args__ = (
        UniqueConstraint("user_id", "org_id", name="uq_membership_user_org"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    org_id = Column(String, ForeignKey("organizations.id", ondelete="CASCADE"), nullable=False, index=True)
    role = Column(String, default="Citizen", nullable=False)  # Citizen | Officer | Auditor | OrgAdmin
    level_no = Column(Integer, nullable=True)
    status = Column(String, default="active", nullable=False)  # active | pending | removed
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)


class PointsLedger(Base):
    __tablename__ = "points_ledger"

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    points = Column(Integer, nullable=False)
    reason = Column(String, nullable=False)
    complaint_id = Column(String, ForeignKey("complaints.id", ondelete="SET NULL"), nullable=True, index=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)


class RewardBadge(Base):
    __tablename__ = "reward_badges"

    id = Column(String, primary_key=True)
    slug = Column(String, unique=True, nullable=False)
    title = Column(String, nullable=False)
    description = Column(Text, default="", nullable=False)
    icon = Column(String, default="Award", nullable=False)
    rule_key = Column(String, nullable=False)  # reports_count | verified_count | resolved_count | points | streak
    threshold = Column(Integer, nullable=False, default=1)


class UserBadge(Base):
    __tablename__ = "user_badges"
    __table_args__ = (
        UniqueConstraint("user_id", "badge_id", name="uq_user_badge"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    badge_id = Column(String, ForeignKey("reward_badges.id", ondelete="CASCADE"), nullable=False)
    awarded_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)


class RewardCosmetic(Base):
    __tablename__ = "reward_cosmetics"

    id = Column(String, primary_key=True)
    title = Column(String, nullable=False)
    kind = Column(String, nullable=False)  # mascot_accessory | profile_frame
    description = Column(Text, default="", nullable=False)
    min_points = Column(Integer, nullable=False, default=0)
    badge_color = Column(String, default="#B85D3B", nullable=False)


class UserCosmetic(Base):
    __tablename__ = "user_cosmetics"
    __table_args__ = (
        UniqueConstraint("user_id", "cosmetic_id", name="uq_user_cosmetic"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    cosmetic_id = Column(String, ForeignKey("reward_cosmetics.id", ondelete="CASCADE"), nullable=False)
    unlocked_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)


class AiPhotoClassificationLog(Base):
    """Non-image metadata log for AI photo suggestion accuracy tracking (never stores photo bytes/paths)."""
    __tablename__ = "ai_photo_classification_logs"

    id = Column(String, primary_key=True)
    org_id = Column(String, ForeignKey("organizations.id", ondelete="CASCADE"), default="default", nullable=False, index=True)
    user_id = Column(String, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
    suggested_category = Column(String, nullable=False)
    confidence = Column(Float, nullable=False)
    suggested_urgency = Column(String, nullable=False)
    suggested_description = Column(Text, default="", nullable=False)
    reason = Column(Text, default="", nullable=False)
    uncertain = Column(Boolean, default=False, nullable=False)
    accepted = Column(Boolean, nullable=True)  # None=unreviewed, True=accepted, False=rejected/edited
    final_category = Column(String, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
    decided_at = Column(DateTime(timezone=True), nullable=True)
