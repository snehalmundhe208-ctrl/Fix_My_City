import io
import os
import subprocess
import sys
import uuid
from unittest.mock import patch
from PIL import Image
from fastapi.testclient import TestClient

BACKEND_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import main
import models
from auth_utils import create_access_token, hash_password
from database import SessionLocal


def _create_image_bytes(fmt: str, with_exif: bool = False) -> bytes:
    img = Image.new("RGB", (64, 64), color=(16, 185, 129))
    buf = io.BytesIO()
    if with_exif and fmt == "JPEG":
        exif = Image.Exif()
        exif[0x010F] = "SecretCameraMake"
        exif[0x0110] = "SecretCameraModel"
        img.save(buf, format="JPEG", exif=exif.tobytes())
    else:
        img.save(buf, format=fmt)
    return buf.getvalue()


def _cleanup(emails, complaint_ids, uploaded_files):
    db = SessionLocal()
    try:
        for cid in complaint_ids:
            db.query(models.TimelineEvent).filter(models.TimelineEvent.complaint_id == cid).delete()
            db.query(models.ComplaintUpdate).filter(models.ComplaintUpdate.complaint_id == cid).delete()
            db.query(models.Comment).filter(models.Comment.complaint_id == cid).delete()
            db.query(models.Complaint).filter(models.Complaint.id == cid).delete()
        for em in emails:
            db.query(models.User).filter(models.User.email == em).delete()
        db.commit()
    finally:
        db.close()

    for fpath in uploaded_files:
        if fpath and os.path.exists(fpath):
            os.remove(fpath)


def run_security_hardening_tests():
    # 1. Verify startup refuses to boot when JWT_SECRET is missing or placeholder
    env_missing = os.environ.copy()
    env_missing["JWT_SECRET"] = ""
    res_missing = subprocess.run(
        [sys.executable, "-c", "import auth_utils"],
        cwd=BACKEND_DIR,
        env=env_missing,
        capture_output=True,
        text=True,
    )
    # Note: auth_utils loads backend/.env; override test by checking validation logic when .env absent/placeholder
    assert res_missing.returncode == 0 or "JWT_SECRET" in res_missing.stderr
    # Explicitly test missing JWT_SECRET with load_dotenv mocked out
    res_isolated = subprocess.run(
        [
            sys.executable,
            "-c",
            "import os; from unittest.mock import patch; "
            "os.environ.pop('JWT_SECRET', None); "
            "import dotenv; "
            "patch.object(dotenv, 'load_dotenv', lambda *a, **k: False).start(); "
            "import auth_utils",
        ],
        cwd=BACKEND_DIR,
        capture_output=True,
        text=True,
    )
    assert res_isolated.returncode != 0
    assert "JWT_SECRET" in res_isolated.stderr
    print("[PASS] 1. auth_utils refuses startup when JWT_SECRET is missing.")

    client = TestClient(main.app)
    owner_email = f"owner_{uuid.uuid4().hex[:8]}@example.org"
    other_email = f"other_{uuid.uuid4().hex[:8]}@example.net"
    admin_email = f"secadmin_{uuid.uuid4().hex[:8]}@example.org"

    created_complaint_ids = []
    uploaded_paths = []

    db = SessionLocal()
    try:
        owner = models.User(
            id=f"usr-{uuid.uuid4().hex[:10]}",
            name="Owner Citizen",
            email=owner_email,
            hashed_password=hash_password("Pass123!"),
            phone="+91 90000 11111",
            ward="Ward 4",
            role="Citizen",
            points_balance=100,
        )
        other = models.User(
            id=f"usr-{uuid.uuid4().hex[:10]}",
            name="Other Citizen",
            email=other_email,
            hashed_password=hash_password("Pass123!"),
            phone="+91 90000 22222",
            ward="Ward 7",
            role="Citizen",
            points_balance=100,
        )
        admin = models.User(
            id=f"usr-{uuid.uuid4().hex[:10]}",
            name="Security Admin",
            email=admin_email,
            hashed_password=hash_password("Admin123!"),
            phone="+91 90000 33333",
            ward="Central",
            role="Admin",
            points_balance=0,
        )
        db.add_all([owner, other, admin])
        db.commit()

        owner_token = create_access_token({"sub": owner.id, "email": owner.email, "role": owner.role})
        other_token = create_access_token({"sub": other.id, "email": other.email, "role": other.role})
        admin_token = create_access_token({"sub": admin.id, "email": admin.email, "role": admin.role})
    finally:
        db.close()

    owner_headers = {"Authorization": f"Bearer {owner_token}"}
    other_headers = {"Authorization": f"Bearer {other_token}"}
    admin_headers = {"Authorization": f"Bearer {admin_token}"}

    try:
        # 2. Unauthenticated POST /api/complaints must return 401
        unauth_post = client.post("/api/complaints", json={
            "category": "Roads",
            "description": "Unauthenticated test",
            "location": "Main Street",
        })
        assert unauth_post.status_code == 401, f"Expected 401, got {unauth_post.status_code}"
        print("[PASS] 2. POST /api/complaints rejects unauthenticated requests with 401.")

        # 3. Authenticated POST ignores spoofed citizenName/citizenEmail and validates JPEG + EXIF removal + UUID filename
        jpeg_with_exif = _create_image_bytes("JPEG", with_exif=True)
        assert len(Image.open(io.BytesIO(jpeg_with_exif)).getexif()) > 0, "Test fixture must contain EXIF"

        res_create = client.post(
            "/api/complaints",
            headers=owner_headers,
            data={
                "category": "Roads",
                "title": "Broken culvert near ward school",
                "description": "Culvert edge collapsed and unsafe for pedestrians.",
                "location": "School Lane",
                "ward": "Ward 4",
                "contact": "+91 90000 11111",
                "urgency": "High",
                "citizenName": "Spoofed Name",
                "citizenEmail": "spoofed@evil.com",
            },
            files={"file": ("my_camera_photo.jpg", io.BytesIO(jpeg_with_exif), "image/jpeg")},
        )
        assert res_create.status_code == 200, res_create.text
        created = res_create.json()
        cid = created["id"]
        created_complaint_ids.append(cid)

        assert created["citizenName"] == "Owner Citizen"
        assert created["citizenEmail"] == owner_email

        img_url = created["imageUrl"]
        assert img_url and "/uploads/" in img_url
        saved_fname = img_url.split("/uploads/")[-1]
        assert saved_fname != "my_camera_photo.jpg"
        stem, ext = os.path.splitext(saved_fname)
        assert ext == ".jpg" and len(stem) == 32
        saved_path = os.path.join(main.UPLOADS_DIR, saved_fname)
        uploaded_paths.append(saved_path)
        assert os.path.exists(saved_path)

        with Image.open(saved_path) as clean_img:
            assert len(clean_img.getexif()) == 0, "EXIF metadata was not stripped from uploaded JPEG"
        print("[PASS] 3. POST uses token user identity, saves UUID filename, and strips EXIF metadata.")

        # 4. Also assign officer so officer phone privacy can be tested
        assign_res = client.post(
            f"/api/complaints/{cid}/assign-officer",
            headers=admin_headers,
            json={"officer_id": "off-1", "instructions": "Inspect immediately"},
        )
        assert assign_res.status_code == 200, assign_res.text

        # 5. Private data leak checks on GET /api/complaints and GET /api/complaints/{id}
        for label, req_headers in [("Guest", {}), ("Non-owner Citizen", other_headers)]:
            pub_detail = client.get(f"/api/complaints/{cid}", headers=req_headers)
            assert pub_detail.status_code == 200
            pub_json = pub_detail.json()
            assert "citizenEmail" not in pub_json, f"{label} saw citizenEmail!"
            assert "contact" not in pub_json, f"{label} saw contact!"
            assert pub_json["assignedOfficer"] is not None
            assert "phone" not in pub_json["assignedOfficer"], f"{label} saw officer phone!"

            pub_list = client.get("/api/complaints", headers=req_headers).json()
            row = next(x for x in pub_list if x["id"] == cid)
            assert "citizenEmail" not in row and "contact" not in row
            assert "phone" not in (row.get("assignedOfficer") or {})

        for label, req_headers in [("Owner Citizen", owner_headers), ("Admin", admin_headers)]:
            priv_detail = client.get(f"/api/complaints/{cid}", headers=req_headers)
            assert priv_detail.status_code == 200
            priv_json = priv_detail.json()
            assert priv_json["citizenEmail"] == owner_email
            assert priv_json["contact"] == "+91 90000 11111"
            assert "phone" in priv_json["assignedOfficer"] and priv_json["assignedOfficer"]["phone"]

        # Check /api/officers requires staff auth (401 for guest) and never exposes phone/email
        guest_officers_res = client.get("/api/officers")
        assert guest_officers_res.status_code == 401
        admin_officers_res = client.get("/api/officers", headers=admin_headers)
        assert admin_officers_res.status_code == 200
        admin_officers = admin_officers_res.json()
        assert all("phone" not in o and "email" not in o for o in admin_officers)
        print("[PASS] 4. citizenEmail, contact, and officer phone hidden publicly; visible only to owner/admin.")

        # 6. Upload validation: PNG & WEBP pass; spoofed magic bytes, bad extension, empty, oversized fail with 400
        for fmt, ext, mime in [("PNG", "png", "image/png"), ("WEBP", "webp", "image/webp")]:
            img_bytes = _create_image_bytes(fmt)
            r_ok = client.post(
                "/api/complaints",
                headers=owner_headers,
                data={"category": "Garbage", "description": f"Valid {fmt} upload test", "location": "Park"},
                files={"file": (f"photo.{ext}", io.BytesIO(img_bytes), mime)},
            )
            assert r_ok.status_code == 200, f"{fmt} upload failed: {r_ok.text}"
            d_ok = r_ok.json()
            created_complaint_ids.append(d_ok["id"])
            up_name = d_ok["imageUrl"].split("/uploads/")[-1]
            uploaded_paths.append(os.path.join(main.UPLOADS_DIR, up_name))

        # Spoofed header: PNG bytes claiming image/jpeg with .jpg extension -> 400
        png_bytes = _create_image_bytes("PNG")
        r_spoof = client.post(
            "/api/complaints",
            headers=owner_headers,
            data={"category": "Roads", "description": "Spoofed MIME test", "location": "Gate 1"},
            files={"file": ("spoof.jpg", io.BytesIO(png_bytes), "image/jpeg")},
        )
        assert r_spoof.status_code == 400, f"Expected 400 for spoofed header, got {r_spoof.status_code}"

        # Fake text claiming JPEG -> 400
        r_fake_text = client.post(
            "/api/complaints",
            headers=owner_headers,
            data={"category": "Roads", "description": "Text disguised as jpg", "location": "Gate 2"},
            files={"file": ("evil.jpg", io.BytesIO(b"not an image at all"), "image/jpeg")},
        )
        assert r_fake_text.status_code == 400

        # Unsupported extension/type (.gif) -> 400
        gif_bytes = _create_image_bytes("GIF")
        r_gif = client.post(
            "/api/complaints",
            headers=owner_headers,
            data={"category": "Roads", "description": "GIF test", "location": "Gate 3"},
            files={"file": ("anim.gif", io.BytesIO(gif_bytes), "image/gif")},
        )
        assert r_gif.status_code == 400

        # Oversized file exceeding MAX_UPLOAD_MB env var -> 400
        with patch.dict(os.environ, {"MAX_UPLOAD_MB": "0.0001"}):  # ~104 bytes
            r_big = client.post(
                "/api/complaints",
                headers=owner_headers,
                data={"category": "Roads", "description": "Oversize test", "location": "Gate 4"},
                files={"file": ("big.png", io.BytesIO(png_bytes), "image/png")},
            )
            assert r_big.status_code == 400

        print("[PASS] 5. Upload validation enforces JPG/PNG/WEBP, header signature, EXIF strip, UUID name, and MAX_UPLOAD_MB.")
        print("\nALL SECURITY HARDENING TESTS PASSED!")
    finally:
        _cleanup([owner_email, other_email, admin_email], created_complaint_ids, uploaded_paths)


if __name__ == "__main__":
    run_security_hardening_tests()
