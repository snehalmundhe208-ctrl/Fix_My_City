from enum import Enum
from pydantic import BaseModel, EmailStr, Field
from typing import List, Optional, Any
from datetime import datetime


class ComplaintStatus(str, Enum):
    SUBMITTED = "Submitted"
    ASSIGNED = "Assigned"
    IN_PROGRESS = "In Progress"
    RESOLVED = "Resolved"
    CLOSED = "Closed"


ALLOWED_STATUS_TRANSITIONS = {
    ComplaintStatus.SUBMITTED: {ComplaintStatus.ASSIGNED},
    ComplaintStatus.ASSIGNED: {ComplaintStatus.IN_PROGRESS},
    ComplaintStatus.IN_PROGRESS: {ComplaintStatus.RESOLVED},
    ComplaintStatus.RESOLVED: {ComplaintStatus.CLOSED},
    ComplaintStatus.CLOSED: set(),
}

TERMINAL_STATUSES = (ComplaintStatus.RESOLVED.value, ComplaintStatus.CLOSED.value)

# --- Auth Schemas ---
class LoginRequest(BaseModel):
    email: str
    password: str
    role: Optional[str] = "Citizen"

class RegisterRequest(BaseModel):
    name: str
    email: str
    phone: Optional[str] = None
    ward: Optional[str] = "Ward 12"
    password: str

class MfaVerifyRequest(BaseModel):
    email: str
    otp: str

class ResendOtpRequest(BaseModel):
    email: str

class ForgotPasswordRequest(BaseModel):
    email: str

class ResetPasswordRequest(BaseModel):
    email: str
    otp: str
    new_password: str

class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = None
    phone: Optional[str] = None
    ward: Optional[str] = None

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

class UserResponse(BaseModel):
    id: str
    name: str
    email: str
    phone: Optional[str] = None
    ward: str
    role: str
    points_balance: int

# --- Officer Schemas ---
class OfficerResponse(BaseModel):
    id: str
    name: str
    department: str
    ward: str
    phone: str
    active_cases: int

# --- Complaint Schemas ---
class TimelineEventSchema(BaseModel):
    step: str
    status: str
    time: str
    desc: Optional[str] = ""

class ComplaintUpdateSchema(BaseModel):
    title: str
    time: str
    icon: Optional[str] = "file-text"

class CommentSchema(BaseModel):
    id: str
    user: str
    text: str
    time: str
    isOfficial: Optional[bool] = False

class CompensationSchema(BaseModel):
    id: Optional[int] = None
    amount: str
    amountInr: Optional[int] = None
    type: str
    reason: str
    date: str
    status: Optional[str] = "Paid"
    chosenOption: Optional[str] = None
    chosenAt: Optional[str] = None
    expiresAt: Optional[str] = None
    payoutId: Optional[str] = None
    pointsAwarded: Optional[int] = None
    donationWard: Optional[str] = None
    maskedUpiId: Optional[str] = None

class FeedbackSchema(BaseModel):
    id: int
    complaintId: str
    citizenId: str
    citizenName: str
    rating: int
    comment: Optional[str] = None
    createdAt: str
    updatedAt: str

class FeedbackCreateRequest(BaseModel):
    rating: int = Field(..., ge=1, le=5)
    comment: Optional[str] = None

class PublicOfficerInfo(BaseModel):
    name: str
    designation: Optional[str] = None
    assignedAt: Optional[str] = None

class OfficerInfo(PublicOfficerInfo):
    phone: Optional[str] = None

class ComplaintCreate(BaseModel):
    title: Optional[str] = None
    category: str
    description: str
    location: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    ward: Optional[str] = None
    contact: Optional[str] = ""
    urgency: Optional[str] = "Medium"
    imageUrl: Optional[str] = None
    masterId: Optional[str] = None


class DuplicateCheckRequest(BaseModel):
    category: str
    description: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    ward: Optional[str] = None


class PublicComplaintResponse(BaseModel):
    id: str
    title: str
    category: str
    description: str
    location: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    ward: str
    status: str
    urgency: str
    reportedAt: str
    reportedDate: str
    citizenName: str
    department: str
    assignedOfficer: Optional[PublicOfficerInfo] = None
    upvotes: int
    hasUpvoted: Optional[bool] = False
    commentsCount: int
    comments: List[CommentSchema] = []
    timeline: List[TimelineEventSchema] = []
    updates: List[ComplaintUpdateSchema] = []
    slaDeadline: str
    isBreached: bool
    compensationCredited: Optional[CompensationSchema] = None
    imageUrl: Optional[str] = None
    masterId: Optional[str] = None
    childrenCount: Optional[int] = 0

class ComplaintResponse(PublicComplaintResponse):
    contact: str
    citizenEmail: str
    assignedOfficer: Optional[OfficerInfo] = None
    feedback: Optional[FeedbackSchema] = None

# --- Admin Action Schemas ---
class AssignOfficerRequest(BaseModel):
    officer_id: str
    instructions: Optional[str] = ""

class UpdateStatusRequest(BaseModel):
    status: ComplaintStatus
    notes: Optional[str] = ""

class ReopenComplaintRequest(BaseModel):
    notes: Optional[str] = ""

class TriggerCompensationRequest(BaseModel):
    amount: str = "₹250"
    type: str = "Cash DBT Bank Transfer"
    reason: str = "Citizen Charter SLA Deadline Exceeded"

class AddCommentRequest(BaseModel):
    text: str
    user_name: Optional[str] = None
    is_official: Optional[bool] = False

class AdminReplyRequest(BaseModel):
    text: str

# --- Rewards Schemas ---
class RewardItemResponse(BaseModel):
    id: str
    title: str
    points: int
    category: str
    icon: str
    description: str
    code: str

class RedeemRequest(BaseModel):
    reward_id: str
    user_email: Optional[str] = None
    idempotency_key: Optional[str] = None


# --- CityAssist Chatbot Schemas ---
class AssistRequest(BaseModel):
    message: str


class AssistResponse(BaseModel):
    reply: str
    sources: List[str] = []
    usedTicketLookup: bool = False


class NotificationResponse(BaseModel):
    id: int
    complaintId: Optional[str] = None
    message: str
    isRead: bool
    createdAt: str
