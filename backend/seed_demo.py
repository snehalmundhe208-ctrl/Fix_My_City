import json
import os
import random
import secrets
from datetime import datetime, timedelta, timezone

# Ensure DEMO_MODE=true when invoked standalone unless explicitly disabled
if os.getenv("DEMO_MODE") is None:
    os.environ["DEMO_MODE"] = "true"

from dotenv import load_dotenv

BACKEND_DIR = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(BACKEND_DIR, ".env"))

from faker import Faker

import database
import escalation
import models
from auth_utils import hash_password


CATEGORIES = [
    ("Roads", "Road Infrastructure", ["Deep pothole near junction", "Damaged asphalt stretch", "Broken footpath slab", "Sunken manhole cover"]),
    ("Garbage", "Solid Waste Management", ["Overflowing community bin", "Uncollected street waste", "Illegal garbage dumping", "Blocked market lane waste"]),
    ("Drainage", "Stormwater Drainage", ["Clogged stormwater drain", "Severe monsoon waterlogging", "Open sewer grate overflow", "Blocked culvert near main road"]),
    ("Water Supply", "Water Supply Board", ["Main pipeline leakage", "Low water pressure in lane", "Contaminated tap water", "Broken street valve"]),
    ("Streetlights", "Electrical Division", ["Unlit LED street poles", "Flickering junction light", "Dark residential alley", "Damaged streetlight timer"]),
]

WARDS = [f"Ward {i}" for i in range(1, 11)]

DEFAULT_WARD_PROFILES = {
    "Ward 1": {"tier": "good", "resolve_prob": 0.88, "breach_prob": 0.06, "outside_prob": 0.02, "rating_range": [4, 5]},
    "Ward 2": {"tier": "good", "resolve_prob": 0.86, "breach_prob": 0.08, "outside_prob": 0.02, "rating_range": [4, 5]},
    "Ward 3": {"tier": "good", "resolve_prob": 0.84, "breach_prob": 0.10, "outside_prob": 0.03, "rating_range": [4, 5]},
    "Ward 4": {"tier": "average", "resolve_prob": 0.68, "breach_prob": 0.22, "outside_prob": 0.07, "rating_range": [3, 5]},
    "Ward 5": {"tier": "average", "resolve_prob": 0.65, "breach_prob": 0.25, "outside_prob": 0.08, "rating_range": [3, 4]},
    "Ward 6": {"tier": "average", "resolve_prob": 0.63, "breach_prob": 0.27, "outside_prob": 0.09, "rating_range": [3, 4]},
    "Ward 7": {"tier": "average", "resolve_prob": 0.60, "breach_prob": 0.30, "outside_prob": 0.10, "rating_range": [2, 4]},
    "Ward 8": {"tier": "poor", "resolve_prob": 0.38, "breach_prob": 0.52, "outside_prob": 0.22, "rating_range": [1, 3]},
    "Ward 9": {"tier": "poor", "resolve_prob": 0.34, "breach_prob": 0.58, "outside_prob": 0.26, "rating_range": [1, 3]},
    "Ward 10": {"tier": "poor", "resolve_prob": 0.30, "breach_prob": 0.62, "outside_prob": 0.30, "rating_range": [1, 3]},
}

DEFAULT_SEASONAL_WEIGHTS = {
    "monsoon": {"months": [6, 7, 8, 9], "weights": {"Drainage": 40, "Roads": 28, "Garbage": 14, "Water Supply": 10, "Streetlights": 8}},
    "summer": {"months": [3, 4, 5], "weights": {"Water Supply": 36, "Garbage": 22, "Streetlights": 16, "Roads": 14, "Drainage": 12}},
    "default": {"months": [1, 2, 10, 11, 12], "weights": {"Roads": 24, "Garbage": 24, "Streetlights": 20, "Water Supply": 18, "Drainage": 14}},
}


def _get_bbox_from_env() -> dict:
    return {
        "min_lat": float(os.getenv("DEMO_CITY_BBOX_MIN_LAT", "18.9200")),
        "max_lat": float(os.getenv("DEMO_CITY_BBOX_MAX_LAT", "19.2500")),
        "min_lng": float(os.getenv("DEMO_CITY_BBOX_MIN_LNG", "72.7800")),
        "max_lng": float(os.getenv("DEMO_CITY_BBOX_MAX_LNG", "72.9900")),
    }


def _upsert_config(db, key: str, value: str, description: str, now: datetime):
    row = db.query(models.EscalationConfig).filter(models.EscalationConfig.key == key).first()
    if row:
        return row.value
    db.add(models.EscalationConfig(key=key, value=value, description=description, updated_at=now))
    db.flush()
    return value


def seed_demo(force_count: int = None) -> dict:
    if not database.DEMO_MODE:
        raise RuntimeError("seed_demo.py can only run when DEMO_MODE=true so real data is never modified.")

    database.Base.metadata.create_all(bind=database.engine)
    escalation.ensure_escalation_schema_migrations()

    db = database.SessionLocal()
    try:
        escalation.seed_escalation_defaults(db)
        now = datetime.now(timezone.utc)

        seed_val = int(os.getenv("DEMO_SEED_RANDOM_SEED", "42"))
        target_count = int(force_count if force_count is not None else os.getenv("DEMO_COMPLAINT_COUNT", "3200"))

        # Idempotency check
        marker = db.query(models.EscalationConfig).filter(models.EscalationConfig.key == "demo_seed_completed").first()
        existing_count = db.query(models.Complaint).count()
        if marker and marker.value == "true" and existing_count >= target_count:
            return {
                "skipped": True,
                "complaints": existing_count,
                "users": db.query(models.User).count(),
                "officers": db.query(models.Officer).count(),
                "escalation_history": db.query(models.EscalationHistory).count(),
                "feedback": db.query(models.ComplaintFeedback).count(),
                "upvotes": db.query(models.ComplaintUpvote).count(),
            }

        # Store simulation config in escalation_config
        bbox = _get_bbox_from_env()
        _upsert_config(db, "demo_seed_random_seed", str(seed_val), "Reproducible RNG seed for demo simulation", now)

        # Populate default org settings (helpline, email, wards, map_center) from presets + bbox
        default_org = db.query(models.Organization).filter(models.Organization.id == "default").first()
        if default_org:
            presets_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "presets", "org_presets.json")
            mun_preset = {}
            if os.path.exists(presets_path):
                with open(presets_path, "r", encoding="utf-8") as f:
                    mun_preset = json.load(f).get("municipal", {})
            try:
                cur_s = json.loads(default_org.settings_json or "{}")
                if not isinstance(cur_s, dict):
                    cur_s = {}
            except Exception:
                cur_s = {}
            if not cur_s.get("helpline") and mun_preset.get("helpline"):
                cur_s["helpline"] = mun_preset["helpline"]
            if not cur_s.get("email") and mun_preset.get("email"):
                cur_s["email"] = mun_preset["email"]
            if not cur_s.get("wards"):
                cur_s["wards"] = WARDS
            if not cur_s.get("map_center"):
                cur_s["map_center"] = {
                    "lat": round((bbox["min_lat"] + bbox["max_lat"]) / 2.0, 4),
                    "lng": round((bbox["min_lng"] + bbox["max_lng"]) / 2.0, 4),
                    "zoom": 11,
                }
            default_org.settings_json = json.dumps(cur_s)
        _upsert_config(db, "demo_city_bbox", json.dumps(bbox), "City bounding box for simulated GPS coordinates", now)
        ward_profiles_json = _upsert_config(
            db, "demo_ward_profiles", json.dumps(DEFAULT_WARD_PROFILES), "Ward performance profiles for demo simulation", now
        )
        seasonal_json = _upsert_config(
            db, "demo_seasonal_weights", json.dumps(DEFAULT_SEASONAL_WEIGHTS), "Seasonal category weights for demo simulation", now
        )
        ward_profiles = json.loads(ward_profiles_json)
        seasonal_cfg = json.loads(seasonal_json)

        rng = random.Random(seed_val)
        fake = Faker("en_IN")
        fake.seed_instance(seed_val)

        # Seed service categories & rewards if empty
        if db.query(models.ServiceCategory).count() == 0:
            db.add_all([
                models.ServiceCategory(id="roads", name="Roads", desc="Potholes, asphalt defects, footpaths", icon="Road", sla_hours=48),
                models.ServiceCategory(id="garbage", name="Garbage", desc="Overflowing bins and street sweeping", icon="Trash2", sla_hours=24),
                models.ServiceCategory(id="drainage", name="Drainage", desc="Blocked stormwater drains and waterlogging", icon="Droplets", sla_hours=24),
                models.ServiceCategory(id="water", name="Water Supply", desc="Pipeline leaks and water pressure issues", icon="Wrench", sla_hours=12),
                models.ServiceCategory(id="streetlights", name="Streetlights", desc="Unlit LED poles and dark alleys", icon="Lightbulb", sla_hours=24),
            ])
        if db.query(models.RewardItem).count() == 0:
            db.add_all([
                models.RewardItem(id="rew-1", title="Monthly City Bus Pass", points_required=100, category="Transit", icon="Bus", description="Free municipal transit pass", code="BUS-DEMO"),
                models.RewardItem(id="rew-2", title="Civic Champion Badge", points_required=250, category="Recognition", icon="Award", description="Verified Ward Champion recognition", code="CHAMP-DEMO"),
            ])

        # Generate synthetic staff & citizens using Faker (no real people)
        demo_pw_hash = hash_password(os.getenv("DEMO_ADMIN_PASSWORD") or secrets.token_urlsafe(12))
        users_to_add = []
        officers_to_add = []

        if not db.query(models.User).filter(models.User.role == "SuperAdmin").first():
            users_to_add.append(models.User(
                id="demo-superadmin",
                name=fake.name(),
                email="demo.superadmin@example.org",
                hashed_password=demo_pw_hash,
                phone=fake.msisdn()[:10],
                ward="HQ",
                role="SuperAdmin",
                points_balance=0,
            ))
        if not db.query(models.User).filter(models.User.role == "Auditor").first():
            users_to_add.append(models.User(
                id="demo-auditor",
                name=fake.name(),
                email="demo.auditor@example.org",
                hashed_password=demo_pw_hash,
                phone=fake.msisdn()[:10],
                ward="HQ",
                role="Auditor",
                points_balance=0,
            ))

        officer_ids_by_ward = {w: [] for w in WARDS}
        for idx in range(20):
            ward = WARDS[idx % len(WARDS)]
            cat_name, dept_name, _ = CATEGORIES[idx % len(CATEGORIES)]
            off_id = f"demo-off-{idx + 1:02d}"
            off_name = fake.name()
            off_phone = fake.msisdn()[:10]
            officers_to_add.append(models.Officer(
                id=off_id,
                name=off_name,
                department=dept_name,
                ward=ward,
                phone=off_phone,
                active_cases=0,
                is_active=True,
            ))
            users_to_add.append(models.User(
                id=f"demo-usr-off-{idx + 1:02d}",
                name=off_name,
                email=f"officer.{idx + 1}@demo.fixmycity.invalid",
                hashed_password=demo_pw_hash,
                phone=off_phone,
                ward=ward,
                role="Officer",
                level_no=(idx % 4) + 1,
                department=cat_name,
                points_balance=0,
            ))
            officer_ids_by_ward[ward].append(off_id)

        citizens = []
        for idx in range(60):
            ward = WARDS[idx % len(WARDS)]
            c_name = fake.name()
            c_email = f"citizen.{idx + 1}@demo.fixmycity.invalid"
            c_phone = fake.msisdn()[:10]
            cit = models.User(
                id=f"demo-cit-{idx + 1:03d}",
                name=c_name,
                email=c_email,
                hashed_password=demo_pw_hash,
                phone=c_phone,
                ward=ward,
                role="Citizen",
                points_balance=rng.randint(50, 600),
            )
            citizens.append(cit)
            users_to_add.append(cit)

        db.bulk_save_objects(users_to_add)
        db.bulk_save_objects(officers_to_add)
        db.flush()

        memberships_to_add = [
            models.Membership(
                user_id=u.id,
                org_id="default",
                role="OrgAdmin" if u.role in ("SuperAdmin", "Admin") else u.role,
                level_no=u.level_no,
                status="active",
            )
            for u in users_to_add
            if u.role != "PlatformAdmin"
        ]
        if memberships_to_add:
            db.bulk_save_objects(memberships_to_add)
            db.flush()

        # Chronic hotspot coordinates inside city bounding box
        chronic_spots = [
            (
                round(rng.uniform(bbox["min_lat"] + 0.01, bbox["max_lat"] - 0.01), 6),
                round(rng.uniform(bbox["min_lng"] + 0.01, bbox["max_lng"] - 0.01), 6),
                WARDS[i % len(WARDS)],
                f"Chronic Hotspot Sector {i + 1}, {fake.street_name()}",
            )
            for i in range(6)
        ]

        sla_map = {
            (r.category, r.level_no): float(r.deadline_hours)
            for r in db.query(models.EscalationSLA).all()
        }

        complaints_batch = []
        history_batch = []
        feedback_batch = []
        upvote_batch = []
        officer_active_counts = {oid: 0 for oid_list in officer_ids_by_ward.values() for oid in oid_list}

        start_dt = now - timedelta(days=365)

        for seq in range(1, target_count + 1):
            cid = f"CM-{seq:04d}"
            created_at = start_dt + timedelta(seconds=rng.randint(0, 365 * 86400 - 3600))
            month = created_at.month

            # Seasonal category weighting
            if month in seasonal_cfg["monsoon"]["months"]:
                cat_weights = seasonal_cfg["monsoon"]["weights"]
            elif month in seasonal_cfg["summer"]["months"]:
                cat_weights = seasonal_cfg["summer"]["weights"]
            else:
                cat_weights = seasonal_cfg["default"]["weights"]

            cat_names = [c[0] for c in CATEGORIES]
            weights = [cat_weights.get(cn, 20) for cn in cat_names]
            chosen_cat = rng.choices(CATEGORIES, weights=weights, k=1)[0]
            cat_name, dept_name, title_templates = chosen_cat

            # Chronic spot (~20%) vs distributed ward location
            if rng.random() < 0.20:
                spot_lat, spot_lng, ward, loc_prefix = rng.choice(chronic_spots)
                lat = round(min(bbox["max_lat"], max(bbox["min_lat"], spot_lat + rng.uniform(-0.0004, 0.0004))), 6)
                lng = round(min(bbox["max_lng"], max(bbox["min_lng"], spot_lng + rng.uniform(-0.0004, 0.0004))), 6)
                location = f"{loc_prefix}, {ward}"
            else:
                ward = rng.choice(WARDS)
                lat = round(rng.uniform(bbox["min_lat"], bbox["max_lat"]), 6)
                lng = round(rng.uniform(bbox["min_lng"], bbox["max_lng"]), 6)
                location = f"{fake.street_address().splitlines()[0]}, {ward}"

            profile = ward_profiles[ward]
            cit = rng.choice(citizens)
            off_id = rng.choice(officer_ids_by_ward[ward])
            l1_hours = sla_map.get((cat_name, 1), 24.0)

            is_resolved = rng.random() < profile["resolve_prob"]
            if is_resolved:
                status = "Resolved"
                current_level = 1 if rng.random() > profile["breach_prob"] else rng.choice([2, 3])
                escalation_status = "Active"
                is_breached = current_level > 1
                res_hours = rng.uniform(4.0, l1_hours * (1.8 if is_breached else 0.9))
                resolved_at = min(now, created_at + timedelta(hours=res_hours))
                level_deadline = created_at + timedelta(hours=l1_hours * current_level)
            else:
                is_outside = rng.random() < profile["outside_prob"]
                is_breached = is_outside or (rng.random() < profile["breach_prob"])
                status = rng.choice(["Submitted", "In Progress"])
                resolved_at = None
                if is_outside:
                    current_level = 4
                    escalation_status = "Escalated Outside"
                    level_deadline = created_at + timedelta(hours=l1_hours * 4)
                elif is_breached:
                    current_level = rng.choice([2, 3, 4])
                    escalation_status = "Active"
                    level_deadline = created_at + timedelta(hours=l1_hours * current_level)
                else:
                    current_level = 1
                    escalation_status = "Active"
                    level_deadline = created_at + timedelta(hours=l1_hours)
                officer_active_counts[off_id] += 1

            # Upvotes (0..8)
            upvote_count = rng.choices([0, 1, 2, 3, 5, 7], weights=[40, 22, 16, 10, 7, 5], k=1)[0]
            if upvote_count > 0:
                voters = rng.sample(citizens, k=min(upvote_count, len(citizens)))
                for v in voters:
                    upvote_batch.append(models.ComplaintUpvote(
                        user_id=v.id,
                        complaint_id=cid,
                        created_at=created_at.replace(tzinfo=None),
                    ))

            complaints_batch.append(models.Complaint(
                id=cid,
                title=f"{rng.choice(title_templates)} near {ward}",
                category=cat_name,
                department=dept_name,
                description=f"Simulated civic issue reported in {ward} ({cat_name}).",
                location=location,
                latitude=lat,
                longitude=lng,
                ward=ward,
                contact=cit.phone,
                citizen_name=cit.name,
                citizen_email=cit.email,
                status=status,
                urgency=rng.choice(["Low", "Medium", "High"]),
                reported_at=created_at.strftime("%d %b %Y"),
                reported_date=created_at.strftime("%Y-%m-%dT%H:%M:%SZ"),
                assigned_officer_id=off_id,
                upvotes=upvote_count,
                sla_deadline=level_deadline.strftime("%Y-%m-%dT%H:%M:%SZ"),
                is_breached=is_breached,
                created_at=created_at,
                current_level=current_level,
                level_deadline=level_deadline,
                escalation_status=escalation_status,
                resolved_at=resolved_at,
            ))

            # Escalation history for escalated complaints
            if current_level > 1:
                for lvl in range(1, current_level):
                    esc_at = min(now, created_at + timedelta(hours=l1_hours * lvl))
                    history_batch.append(models.EscalationHistory(
                        complaint_id=cid,
                        from_level=lvl,
                        to_level=lvl + 1,
                        reason=f"Simulated SLA escalation from L{lvl} to L{lvl + 1}",
                        triggered_by="auto",
                        at=esc_at,
                    ))
                if escalation_status == "Escalated Outside":
                    history_batch.append(models.EscalationHistory(
                        complaint_id=cid,
                        from_level=4,
                        to_level=4,
                        reason="Deadline missed at final level L4",
                        triggered_by="auto",
                        at=min(now, created_at + timedelta(hours=l1_hours * 4)),
                    ))

            # Citizen feedback on ~70% of resolved complaints
            if is_resolved and rng.random() < 0.70:
                r_low, r_high = profile["rating_range"]
                rating = rng.randint(r_low, r_high)
                feedback_batch.append(models.ComplaintFeedback(
                    complaint_id=cid,
                    citizen_id=cit.id,
                    rating=rating,
                    comment=f"Simulated citizen rating ({rating}/5) for {ward}.",
                    created_at=resolved_at or now,
                    updated_at=resolved_at or now,
                ))

        db.bulk_save_objects(complaints_batch)
        db.bulk_save_objects(history_batch)
        db.bulk_save_objects(feedback_batch)
        db.bulk_save_objects(upvote_batch)

        # Sync officer active_cases & ticket counter
        for oid, cnt in officer_active_counts.items():
            db.query(models.Officer).filter(models.Officer.id == oid).update({"active_cases": cnt})

        tc = db.query(models.TicketCounter).filter(models.TicketCounter.name == "complaint").first()
        if tc:
            tc.last_number = max(tc.last_number, target_count)
        else:
            db.add(models.TicketCounter(name="complaint", last_number=target_count))

        _upsert_config(db, "demo_seed_completed", "true", "Idempotency flag for simulated historical demo seed", now)
        db.commit()

        return {
            "skipped": False,
            "complaints": len(complaints_batch),
            "users": len(users_to_add),
            "officers": len(officers_to_add),
            "escalation_history": len(history_batch),
            "feedback": len(feedback_batch),
            "upvotes": len(upvote_batch),
        }
    finally:
        db.close()


if __name__ == "__main__":
    summary = seed_demo()
    print(json.dumps(summary, indent=2))
