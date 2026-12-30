import json
import os
from database import SessionLocal, engine, Base
import models
from auth_utils import hash_password

_WEAK_OR_PLACEHOLDER_PASSWORDS = {
    "",
    "admin",
    "admin123",
    "adminsecure123",
    "citizenpass123",
    "password",
    "password123",
    "change-me",
    "changeme",
    "your-strong-initial-admin-password",
    "your-demo-citizen-password",
}


def _is_production() -> bool:
    env = (os.getenv("APP_ENV") or "development").strip().lower()
    return env in {"production", "prod"}


def _is_demo_seed_enabled() -> bool:
    if _is_production():
        return False
    return (os.getenv("ENABLE_DEMO_SEED") or "").strip().lower() in {"1", "true", "yes"}


def _validate_bootstrap_password(password: str, label: str, min_length: int = 10) -> None:
    cleaned = (password or "").strip()
    if cleaned.lower() in _WEAK_OR_PLACEHOLDER_PASSWORDS or len(cleaned) < min_length:
        raise ValueError(
            f"{label} must be at least {min_length} characters and must not be a default or placeholder value."
        )


def bootstrap_admin(db) -> bool:
    """One-time secure admin bootstrap using environment variables.

    Never creates an admin with a default password and never overwrites an existing admin.
    Returns True if a new admin account was created.
    """
    existing_admin = db.query(models.User).filter(models.User.role.in_(["Admin", "SuperAdmin"])).first()
    if existing_admin:
        return False

    email = (os.getenv("BOOTSTRAP_ADMIN_EMAIL") or "").strip().lower()
    password = os.getenv("BOOTSTRAP_ADMIN_PASSWORD") or ""
    if not email and not password:
        print(
            "No admin account found. Set BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD "
            "to perform one-time admin bootstrap."
        )
        return False
    if not email or not password:
        raise ValueError(
            "Both BOOTSTRAP_ADMIN_EMAIL and BOOTSTRAP_ADMIN_PASSWORD must be set for admin bootstrap."
        )

    _validate_bootstrap_password(password, "BOOTSTRAP_ADMIN_PASSWORD", min_length=10)

    existing_email_user = db.query(models.User).filter(models.User.email == email).first()
    if existing_email_user:
        raise ValueError(
            f"Cannot bootstrap admin: email '{email}' is already registered to a non-admin account."
        )

    name = (os.getenv("BOOTSTRAP_ADMIN_NAME") or "Municipal Administrator").strip() or "Municipal Administrator"
    phone = (os.getenv("BOOTSTRAP_ADMIN_PHONE") or "").strip() or None
    ward = (os.getenv("BOOTSTRAP_ADMIN_WARD") or "Ward 12").strip() or "Ward 12"

    admin = models.User(
        id="usr-admin-1",
        name=name,
        email=email,
        hashed_password=hash_password(password),
        phone=phone,
        ward=ward,
        role="Admin",
        points_balance=0,
        must_change_password=True,
    )
    db.add(admin)
    db.commit()
    print(f"Bootstrapped initial admin account ({email}). Password change is required after first login.")
    return True


def ensure_reference_data(db):
    """Idempotently seed reference tables (ticket counter, FAQ/SLA docs, portal categories, announcements, testimonials, default org settings)."""
    default_org = db.query(models.Organization).filter(models.Organization.id == "default").first()
    if default_org:
        presets_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "presets", "org_presets.json")
        if os.path.exists(presets_path):
            with open(presets_path, "r", encoding="utf-8") as f:
                mun_preset = json.load(f).get("municipal", {})
            try:
                cur_settings = json.loads(default_org.settings_json or "{}")
                if not isinstance(cur_settings, dict):
                    cur_settings = {}
            except Exception:
                cur_settings = {}
            changed = False
            for k in ("area_label", "helpline", "email", "wards", "map_center", "default_language"):
                if not cur_settings.get(k) and mun_preset.get(k) is not None:
                    cur_settings[k] = mun_preset[k]
                    changed = True
            if changed:
                default_org.settings_json = json.dumps(cur_settings)

    if not db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint").first():
        db.add(models.TicketCounter(name="complaint", last_number=0))

    if db.query(models.KnowledgeDoc).count() == 0:
        db.add_all([
            models.KnowledgeDoc(
                id="sla-water",
                doc_type="SLA",
                title="Water Supply SLA Policy",
                tags="water supply pipe leak pressure contamination hours sla deadline",
                content="Water Supply emergencies including pipe bursts, contaminated or muddy water, and zero pressure have a statutory SLA resolution deadline of 12 hours from complaint registration."
            ),
            models.KnowledgeDoc(
                id="sla-garbage",
                doc_type="SLA",
                title="Garbage & Solid Waste SLA Policy",
                tags="garbage waste bin dump sweeping sanitation hours sla deadline",
                content="Garbage, overflowing municipal bins, and uncollected solid waste complaints have a statutory SLA resolution deadline of 24 hours."
            ),
            models.KnowledgeDoc(
                id="sla-drainage",
                doc_type="SLA",
                title="Drainage & Stormwater SLA Policy",
                tags="drainage drain sewer manhole waterlogging flood hours sla deadline",
                content="Stormwater drainage blockages, open manholes, and sewage leaks have a statutory SLA resolution deadline of 24 hours."
            ),
            models.KnowledgeDoc(
                id="sla-streetlights",
                doc_type="SLA",
                title="Streetlights Maintenance SLA Policy",
                tags="streetlight pole dark electrical light hours sla deadline",
                content="Non-functional streetlights, feeder faults, and hanging electrical cables have a statutory SLA resolution deadline of 24 hours."
            ),
            models.KnowledgeDoc(
                id="sla-roads",
                doc_type="SLA",
                title="Roads & Potholes SLA Policy",
                tags="road pothole asphalt pavement speed breaker hours sla deadline",
                content="Road potholes, damaged pavements, and resurfacing grievances have a statutory SLA resolution deadline of 48 hours."
            ),
            models.KnowledgeDoc(
                id="faq-report",
                doc_type="FAQ",
                title="How to Report a Civic Issue",
                tags="report submit complaint photo upload jpg png webp login",
                content="To report a civic issue, sign in to your Citizen account and open Report an Issue. Select a category, describe the issue, enter your location and ward, and optionally attach a JPG, PNG, or WEBP photo up to 5 MB."
            ),
            models.KnowledgeDoc(
                id="faq-rewards",
                doc_type="FAQ",
                title="Citizen Reward Points & Vouchers",
                tags="reward points redeem bus pass voucher tree property tax",
                content="Verified citizens earn +15 reward points when they submit a valid complaint. Points can be redeemed in Citizen Rewards for City Bus Passes (100 pts), Tree Plantation (150 pts), Local Market Vouchers (200 pts), Property Tax Rebates (300 pts), or Civic Champion Badges (500 pts)."
            ),
            models.KnowledgeDoc(
                id="faq-tracking",
                doc_type="FAQ",
                title="How to Track a Complaint & Privacy",
                tags="track status timeline cm- ticket id privacy email phone",
                content="You can track any complaint status and workflow timeline on the Track Complaint page using its ticket ID (e.g. CM-0001). For privacy, citizen contact numbers, email addresses, and officer phone numbers are hidden from public feeds and shown only to the complaint owner or an Administrator."
            ),
            models.KnowledgeDoc(
                id="faq-helpline",
                doc_type="FAQ",
                title="24x7 Civic Helpline & Contact",
                tags="helpline phone call emergency support email contact",
                content="For urgent civic assistance call the 24x7 toll-free helpline at 1800-120-2255 or email help@fixmycity.org."
            ),
        ])

    if db.query(models.ServiceCategory).count() == 0:
        db.add_all([
            models.ServiceCategory(id="garbage", name="Garbage", desc="Door-to-door collection, overflowing bins, bulk waste disposal", icon="Trash2", sla_hours=24),
            models.ServiceCategory(id="roads", name="Roads", desc="Pothole repair, damaged pavements, resurfacing & speed breakers", icon="Truck", sla_hours=48),
            models.ServiceCategory(id="drainage", name="Drainage", desc="Desilting, open manholes, stormwater blocks & sewage leaks", icon="Waves", sla_hours=24),
            models.ServiceCategory(id="streetlights", name="Streetlights", desc="Non-functional lights, loose hanging cables, timer fixes", icon="Lightbulb", sla_hours=24),
            models.ServiceCategory(id="water", name="Water Supply", desc="Pipeline burst, low pressure, water quality & contaminated supply", icon="Droplets", sla_hours=12),
        ])

    if db.query(models.Announcement).count() == 0:
        db.add_all([
            models.Announcement(id="a1", title="Ward 12 Stormwater Drain Desilting Pre-Monsoon Drive starts Friday", date="29 Oct 2026", tag="Public Works"),
            models.Announcement(id="a2", title="New Automated Waste Segregation Facility inaugurated in South Zone", date="28 Oct 2026", tag="Sanitation"),
            models.Announcement(id="a3", title="Pothole Reporting Campaign: Earn 2x Reward Points throughout this week", date="27 Oct 2026", tag="Rewards"),
            models.Announcement(id="a4", title="Special Citizen Grievance Camp at Ward 5 Office on Saturday 10 AM", date="25 Oct 2026", tag="Civic Meet"),
        ])

    if db.query(models.Testimonial).count() == 0:
        db.add_all([
            models.Testimonial(
                id="t1", name="Priya Nair", locality="Ward 14, Kalyani Nagar", initials="PN", stars=5,
                quote="Reported an overflowing garbage dump in the morning. By 3 PM, municipal workers cleared the site. The photo verification gave total transparency!"
            ),
            models.Testimonial(
                id="t2", name="Rajesh Kulkarni", locality="Ward 8, Kothrud", initials="RK", stars=5,
                quote="The open manhole on our street was fixed within 24 hours. Seeing real-time updates and direct visibility into field progress was amazing."
            ),
            models.Testimonial(
                id="t3", name="Sneha Shinde", locality="Ward 12, Swargate", initials="SS", stars=5,
                quote="Earned points by reporting civic issues and redeemed a municipal transit voucher seamlessly!"
            ),
        ])

    db.commit()


def seed_database():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        ensure_reference_data(db)

        if db.query(models.Officer).count() == 0:
            officers = [
                models.Officer(id="off-1", name="Mr. R. Kumar", department="Roads & Civil Infrastructure", ward="Ward 12", phone="+91 98450 78901", active_cases=0, is_active=True),
                models.Officer(id="off-2", name="Ms. S. Patil", department="Water Supply & Sewage Board", ward="Ward 3", phone="+91 94223 11223", active_cases=0, is_active=True),
                models.Officer(id="off-3", name="Mr. V. Deshmukh", department="Solid Waste Management", ward="Ward 5", phone="+91 98900 12344", active_cases=0, is_active=True),
                models.Officer(id="off-4", name="Mr. A. Joshi", department="Electrical Engineering Dept", ward="Ward 14", phone="+91 98221 44556", active_cases=0, is_active=True),
                models.Officer(id="off-5", name="Mrs. Meera Kadam", department="Stormwater Drainage Dept", ward="Ward 8", phone="+91 97655 44332", active_cases=0, is_active=True),
            ]
            db.add_all(officers)

        if db.query(models.RewardItem).count() == 0:
            rewards = [
                models.RewardItem(id="r1", title="City Bus Daily / Monthly Pass", points=100, category="Transit", icon="Bus", description="Unlimited rides on municipal transport buses for a full day.", code="BUS-PASS-7729"),
                models.RewardItem(id="r2", title="Local Market / Kirana Voucher ₹150", points=200, category="Shopping", icon="ShoppingBag", description="Redeemable at 80+ affiliated local grocery stores.", code="MKT-SAVE-150X"),
                models.RewardItem(id="r3", title="Civic Champion Golden Badge & Certificate", points=500, category="Recognition", icon="Award", description="Official recognition signed by Municipal Commissioner.", code="CHAMP-GOLD-99"),
                models.RewardItem(id="r4", title="Tree Plantation in Your Honor", points=150, category="Environment", icon="Trees", description="A native sapling planted in urban forest with geo-tagged cert.", code="TREE-GEO-551"),
                models.RewardItem(id="r5", title="Property Tax Rebate Coupon 5%", points=300, category="Municipal Rebate", icon="Receipt", description="5% discount voucher on annual residential property tax.", code="TAX-REBATE-5PCT")
            ]
            db.add_all(rewards)

        db.commit()

        # One-time secure admin bootstrap from environment variables
        bootstrap_admin(db)

        # Demo citizen & sample complaints are strictly disabled in production and require ENABLE_DEMO_SEED=true
        if not _is_demo_seed_enabled():
            print("Demo seed skipped (set APP_ENV=development and ENABLE_DEMO_SEED=true to seed sample data).")
            return

        demo_email = (os.getenv("DEMO_CITIZEN_EMAIL") or "amit.sharma@example.com").strip().lower()
        demo_password = os.getenv("DEMO_CITIZEN_PASSWORD") or ""
        if not demo_password:
            print("Demo citizen seed skipped (DEMO_CITIZEN_PASSWORD is not set).")
            return

        _validate_bootstrap_password(demo_password, "DEMO_CITIZEN_PASSWORD", min_length=8)

        if not db.query(models.User).filter(models.User.email == demo_email).first():
            citizen = models.User(
                id="usr-citizen-1",
                name="Amit Sharma",
                email=demo_email,
                hashed_password=hash_password(demo_password),
                phone="+91 98220 12345",
                ward="Ward 12",
                role="Citizen",
                points_balance=0,
                must_change_password=False,
            )
            db.add(citizen)
            db.commit()

        if db.query(models.Complaint).count() > 0:
            print("Sample complaints already seeded.")
            return

        print("Seeding development sample complaints...")

        # Initial complaints
        c1 = models.Complaint(
            id="CM-8921",
            title="Deep pothole causing traffic slowdown near Market Yard",
            category="Roads",
            description="A hazardous pothole approximately 2 feet wide has formed right at the entrance of Market Yard Gate 3. Immediate asphalt filling needed.",
            location="Market Yard Gate 3, South Main Road",
            ward="Ward 12",
            contact="+91 98220 12345",
            status="In Progress",
            urgency="High",
            reported_at="2 hours ago",
            reported_date="2026-10-29T19:15:00Z",
            citizen_name="Amit Sharma",
            citizen_email=demo_email,
            department="Roads & Civil Infrastructure",
            assigned_officer_id="off-1",
            upvotes=42,
            sla_deadline="2026-10-30T19:15:00Z",
            is_breached=False,
            image_url="/images/pothole.svg"
        )
        db.add(c1)
        db.flush()

        db.add_all([
            models.TimelineEvent(complaint_id="CM-8921", step="Complaint Registered", status="completed", time_str="Today, 19:15", description="Digital ticket generated & auto-triaged.", order_idx=1),
            models.TimelineEvent(complaint_id="CM-8921", step="Assigned to Ward Officer", status="completed", time_str="Today, 19:40", description="Assigned to Mr. R. Kumar (Junior Engineer).", order_idx=2),
            models.TimelineEvent(complaint_id="CM-8921", step="Field Inspection Completed", status="completed", time_str="Today, 20:30", description="Inspection done. Crew mobilized.", order_idx=3),
            models.TimelineEvent(complaint_id="CM-8921", step="Work in Progress", status="current", time_str="Today, 21:00", description="Asphalt compaction underway.", order_idx=4),
            models.TimelineEvent(complaint_id="CM-8921", step="Resolved & Verified", status="pending", time_str="Pending", description="Site photo verification and citizen sign-off.", order_idx=5),
            models.ComplaintUpdate(complaint_id="CM-8921", title="Field crew mobilized on site", time_str="25m ago", icon="truck"),
            models.ComplaintUpdate(complaint_id="CM-8921", title="Officer assigned: Mr. R. Kumar", time_str="2h ago", icon="user-check"),
            models.Comment(id="c1", complaint_id="CM-8921", user_name="Vikram Mehta", text="I commute here daily. Extremely dangerous at night!", time_str="1h ago", is_official=False),
            models.Comment(id="c2", complaint_id="CM-8921", user_name="Officer R. Kumar", text="Patchwork vehicle dispatched. Will be repaired tonight.", time_str="45m ago", is_official=True)
        ])

        c2 = models.Complaint(
            id="CM-8920",
            title="Overflowing commercial garbage dump opposite Central Park Gate 2",
            category="Garbage",
            description="Municipal bin overflowing for last 48 hours. Foul odor and stray animals.",
            location="Central Park Gate 2, Shivajinagar",
            ward="Ward 5",
            contact="+91 98220 12345",
            status="Submitted",
            urgency="Medium",
            reported_at="3 hours ago",
            reported_date="2026-10-29T18:15:00Z",
            citizen_name="Amit Sharma",
            citizen_email=demo_email,
            department="Solid Waste Management",
            assigned_officer_id=None,
            upvotes=28,
            sla_deadline="2026-10-31T18:15:00Z",
            is_breached=False,
            image_url="/images/garbage.svg"
        )
        db.add(c2)
        db.flush()

        db.add_all([
            models.TimelineEvent(complaint_id="CM-8920", step="Complaint Registered", status="completed", time_str="Today, 18:15", description="Ticket logged. Awaiting triage.", order_idx=1),
            models.TimelineEvent(complaint_id="CM-8920", step="Assigned to Ward Officer", status="pending", time_str="Pending", description="Queue priority: Medium", order_idx=2),
            models.TimelineEvent(complaint_id="CM-8920", step="Work in Progress", status="pending", time_str="Pending", description="Compactor dispatch", order_idx=3),
            models.TimelineEvent(complaint_id="CM-8920", step="Resolved & Verified", status="pending", time_str="Pending", description="Site clearance verification", order_idx=4),
            models.ComplaintUpdate(complaint_id="CM-8920", title="Ticket logged & auto-routed to Solid Waste division", time_str="3h ago", icon="file-text"),
            models.Comment(id="c3", complaint_id="CM-8920", user_name="Sunita Roy", text="Morning walkers having tough time. Please clear urgently.", time_str="2h ago", is_official=False)
        ])

        c3 = models.Complaint(
            id="CM-8890",
            title="Hazardous broken sewer lid at crowded vegetable market",
            category="Drainage",
            description="Heavy iron slab broken, leaving open gap. Delayed beyond statutory 24-hour SLA.",
            location="Subhash Chowk, Ward 7",
            ward="Ward 7",
            contact="+91 98811 00223",
            status="Resolved",
            urgency="Critical",
            reported_at="5 days ago",
            reported_date="2026-10-24T10:00:00Z",
            citizen_name="Amit Sharma",
            citizen_email=demo_email,
            department="Stormwater Drainage Dept",
            assigned_officer_id="off-3",
            upvotes=68,
            sla_deadline="2026-10-25T10:00:00Z",
            is_breached=True,
            image_url="/images/drainage.svg"
        )
        db.add(c3)
        db.flush()

        db.add_all([
            models.TimelineEvent(complaint_id="CM-8890", step="Complaint Registered", status="completed", time_str="24 Oct", description="Logged.", order_idx=1),
            models.TimelineEvent(complaint_id="CM-8890", step="Assigned to Ward Officer", status="completed", time_str="24 Oct", description="Assigned to Mr. V. Deshmukh", order_idx=2),
            models.TimelineEvent(complaint_id="CM-8890", step="Work in Progress", status="completed", time_str="26 Oct", description="Heavy iron lid fitted.", order_idx=3),
            models.TimelineEvent(complaint_id="CM-8890", step="Resolved & Verified", status="completed", time_str="26 Oct", description="Resolved (delayed by 18 hours).", order_idx=4),
        ])

        db.commit()
        print("Database seeded successfully.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()
