import os
import sys
import tempfile
import uuid
from datetime import timedelta

_tmp_dir = tempfile.TemporaryDirectory()
_mt_db_path = os.path.join(_tmp_dir.name, "multitenancy_test.db").replace("\\", "/")

os.environ["DEMO_MODE"] = "true"
os.environ["DEMO_DATABASE_URL"] = f"sqlite:///{_mt_db_path}"
os.environ["DISABLE_ESCALATION_WORKER"] = "true"

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

from fastapi.testclient import TestClient  # noqa: E402

import database  # noqa: E402
import escalation  # noqa: E402
import main  # noqa: E402
import models  # noqa: E402
from auth_utils import create_access_token, hash_password  # noqa: E402


def run_multitenancy_tests():
    client = TestClient(main.app)
    suffix = uuid.uuid4().hex[:6]

    db = database.SessionLocal()
    try:
        # 1. Verify "default" org exists with municipal type
        default_org = db.query(models.Organization).filter(models.Organization.id == "default").first()
        assert default_org is not None and default_org.org_type == "municipal"

        # Create PlatformAdmin, OrgAdminA, CitizenA, CitizenB
        plat = models.User(
            id=f"u-plat-{suffix}",
            name="Platform Admin",
            email=f"plat_{suffix}@example.org",
            hashed_password=hash_password("TestPass123!"),
            role="PlatformAdmin",
        )
        adm_a = models.User(
            id=f"u-adma-{suffix}",
            name="OrgA Admin",
            email=f"adma_{suffix}@example.org",
            hashed_password=hash_password("TestPass123!"),
            role="Citizen",
        )
        cit_a = models.User(
            id=f"u-cita-{suffix}",
            name="Citizen A",
            email=f"cita_{suffix}@example.org",
            hashed_password=hash_password("TestPass123!"),
            role="Citizen",
        )
        cit_b = models.User(
            id=f"u-citb-{suffix}",
            name="Citizen B",
            email=f"citb_{suffix}@example.org",
            hashed_password=hash_password("TestPass123!"),
            role="Citizen",
        )
        db.add_all([plat, adm_a, cit_a, cit_b])
        db.commit()

        plat_tok = create_access_token({"sub": plat.id, "email": plat.email, "role": "PlatformAdmin"})
        adma_tok = create_access_token({"sub": adm_a.id, "email": adm_a.email, "role": "Citizen"})
        cita_tok = create_access_token({"sub": cit_a.id, "email": cit_a.email, "role": "Citizen"})
        citb_tok = create_access_token({"sub": cit_b.id, "email": cit_b.email, "role": "Citizen"})
    finally:
        db.close()

    plat_hdr = {"Authorization": f"Bearer {plat_tok}"}

    # 2. PlatformAdmin creates Org A (society, requires_approval=True) and Org B (ngo, tracking_only=True)
    r_org_a = client.post(
        "/api/platform/orgs",
        json={"name": f"Sunrise Society {suffix}", "org_type": "society", "requires_approval": True, "is_public": True},
        headers=plat_hdr,
    )
    assert r_org_a.status_code == 200, r_org_a.text
    org_a = r_org_a.json()
    assert org_a["orgType"] == "society" and org_a["trackingOnly"] is False

    r_org_b = client.post(
        "/api/platform/orgs",
        json={"name": f"Civic Watch NGO {suffix}", "org_type": "ngo", "requires_approval": False, "is_public": True},
        headers=plat_hdr,
    )
    assert r_org_b.status_code == 200, r_org_b.text
    org_b = r_org_b.json()
    assert org_b["orgType"] == "ngo" and org_b["trackingOnly"] is True

    # Citizen cannot create orgs (403)
    assert client.post("/api/platform/orgs", json={"name": "Nope", "org_type": "municipal"}, headers={"Authorization": f"Bearer {cita_tok}"}).status_code == 403

    # PlatformAdmin cannot read Org A's complaints without membership (403)
    r_plat_comp = client.get("/api/complaints", headers={**plat_hdr, "X-Org-Id": org_a["id"]})
    assert r_plat_comp.status_code == 403, r_plat_comp.text

    # Assign OrgAdmin membership to adm_a in Org A, and active Citizen membership to cit_b in Org B
    db = database.SessionLocal()
    try:
        db.add(models.Membership(user_id=adm_a.id, org_id=org_a["id"], role="OrgAdmin", status="active"))
        db.add(models.Membership(user_id=cit_b.id, org_id=org_b["id"], role="Citizen", status="active"))
        # Add org-specific KnowledgeDocs for chatbot isolation test
        db.add(models.KnowledgeDoc(
            id=f"doc-a-{suffix}",
            org_id=org_a["id"],
            doc_type="FAQ",
            title="Society Lift Policy",
            content="Sunrise Society lift maintenance secret code ALPHA-ORG-A.",
            tags="lift society maintenance",
        ))
        db.add(models.KnowledgeDoc(
            id=f"doc-b-{suffix}",
            org_id=org_b["id"],
            doc_type="FAQ",
            title="NGO Volunteer Policy",
            content="Civic Watch NGO volunteer secret code BETA-ORG-B.",
            tags="ngo volunteer",
        ))
        db.commit()
    finally:
        db.close()

    # 3. Pending member flow in Org A
    r_join_a = client.post(
        "/api/orgs/join",
        json={"invite_code": org_a["inviteCode"]},
        headers={"Authorization": f"Bearer {cita_tok}"},
    )
    assert r_join_a.status_code == 200, r_join_a.text
    assert r_join_a.json()["status"] == "pending"

    # Pending member blocked from listing or creating complaints in Org A (403)
    assert client.get("/api/complaints", headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_a["id"]}).status_code == 403
    assert client.post(
        "/api/complaints",
        json={"category": "Lifts & Elevators", "description": "Lift stuck", "location": "Wing A", "ward": "Wing A"},
        headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_a["id"]},
    ).status_code == 403

    # OrgA Admin approves Citizen A
    r_app = client.put(
        f"/api/org/members/{cit_a.id}",
        json={"status": "active"},
        headers={"Authorization": f"Bearer {adma_tok}", "X-Org-Id": org_a["id"]},
    )
    assert r_app.status_code == 200, r_app.text
    assert r_app.json()["status"] == "active"

    # Now Citizen A creates a complaint in Org A, Citizen B creates a complaint in Org B
    r_ca = client.post(
        "/api/complaints",
        json={"category": "Lifts & Elevators", "description": "Wing A lift cable noise", "location": "Wing A", "ward": "Wing A"},
        headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_a["id"]},
    )
    assert r_ca.status_code == 200, r_ca.text
    comp_a = r_ca.json()

    r_cb = client.post(
        "/api/complaints",
        json={"category": "Local Civic Audit", "description": "NGO audit spot", "location": "Locality 1", "ward": "Locality 1"},
        headers={"Authorization": f"Bearer {citb_tok}", "X-Org-Id": org_b["id"]},
    )
    assert r_cb.status_code == 200, r_cb.text
    comp_b = r_cb.json()
    assert comp_b["escalationStatus"] == "Tracking Only"

    # 4. Cross-tenant isolation tests
    # Citizen A spoofing X-Org-Id: orgB -> 403
    assert client.get("/api/complaints", headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_b["id"]}).status_code == 403
    assert client.get(f"/api/complaints/{comp_b['id']}", headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_b["id"]}).status_code == 403
    # Citizen A requesting Org B's ticket using Org A header -> 404
    assert client.get(f"/api/complaints/{comp_b['id']}", headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_a["id"]}).status_code == 404
    assert client.post(f"/api/complaints/{comp_b['id']}/upvote", headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_a["id"]}).status_code == 404
    assert client.post(f"/api/complaints/{comp_b['id']}/comments", json={"text": "hijack"}, headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_a["id"]}).status_code == 404
    assert client.get(f"/api/complaints/{comp_b['id']}/appeal-pack", headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_a["id"]}).status_code == 404

    # Org A's OrgAdmin cannot modify Org B's levels or categories -> 403
    assert client.put(
        "/api/admin/escalation/levels",
        json=[{"level_no": 1, "designation": "Hijacked", "is_final": True}],
        headers={"Authorization": f"Bearer {adma_tok}", "X-Org-Id": org_b["id"]},
    ).status_code == 403
    assert client.put(
        "/api/org/categories",
        json=[{"name": "Hijacked", "desc": "x", "sla_hours": 1}],
        headers={"Authorization": f"Bearer {adma_tok}", "X-Org-Id": org_b["id"]},
    ).status_code == 403

    # 5. Public slug transparency isolation
    r_pub_a = client.get(f"/api/public/{org_a['slug']}/transparency")
    r_pub_b = client.get(f"/api/public/{org_b['slug']}/transparency")
    assert r_pub_a.status_code == 200 and r_pub_b.status_code == 200
    assert r_pub_a.json()["summary"]["total"] == 1
    assert r_pub_b.json()["summary"]["total"] == 1
    assert r_pub_a.json()["filters"]["wards"] == ["Wing A"]
    assert r_pub_b.json()["filters"]["wards"] == ["Locality 1"]

    # 6. Chatbot isolation
    r_chat_a = client.post(
        "/api/assist",
        json={"message": "lift maintenance secret code"},
        headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_a["id"]},
    )
    assert r_chat_a.status_code == 200
    assert "ALPHA-ORG-A" in r_chat_a.json()["reply"]
    assert "BETA-ORG-B" not in r_chat_a.json()["reply"]

    r_chat_cross = client.post(
        "/api/assist",
        json={"message": "ngo volunteer secret code"},
        headers={"Authorization": f"Bearer {cita_tok}", "X-Org-Id": org_a["id"]},
    )
    assert r_chat_cross.status_code == 200
    assert "BETA-ORG-B" not in r_chat_cross.json()["reply"]

    # 7. Escalation engine org isolation + tracking_only skip
    db = database.SessionLocal()
    try:
        ca_row = db.query(models.Complaint).filter(models.Complaint.id == comp_a["id"]).first()
        cb_row = db.query(models.Complaint).filter(models.Complaint.id == comp_b["id"]).first()
        past = escalation.utc_now() - timedelta(hours=2)
        ca_row.level_deadline = past
        cb_row.level_deadline = past
        db.commit()

        escalation.process_escalations(db)
        db.expire_all()

        ca_after = db.query(models.Complaint).filter(models.Complaint.id == comp_a["id"]).first()
        cb_after = db.query(models.Complaint).filter(models.Complaint.id == comp_b["id"]).first()
        assert ca_after.current_level == 2, f"Expected Org A complaint to escalate to L2, got {ca_after.current_level}"
        assert cb_after.current_level == 1 and cb_after.escalation_status == "Tracking Only", (
            f"Expected tracking_only NGO Org B complaint not to escalate, got level={cb_after.current_level} status={cb_after.escalation_status}"
        )
    finally:
        db.close()

    print("[PASS] Multi-tenancy isolation, OrgAdmin/PlatformAdmin RBAC, pending approval, slug public APIs, RAG isolation, and escalation isolation verified!")


if __name__ == "__main__":
    try:
        run_multitenancy_tests()
        print("ALL MULTI-TENANCY TESTS PASSED!")
    finally:
        database.engine.dispose()
        try:
            _tmp_dir.cleanup()
        except Exception:
            pass
