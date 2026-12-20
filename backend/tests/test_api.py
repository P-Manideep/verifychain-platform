import hashlib
import os
import pytest
from fastapi.testclient import TestClient

os.environ["DATABASE_URL"] = "sqlite:///./test_verifychain.db"
os.environ["BLOCKCHAIN_DIFFICULTY"] = "2"
os.environ["MAX_UPLOAD_SIZE_MB"] = "1"

from app.core.blockchain_manager import blockchain_manager  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402
from app.models.models import BlockchainState  # noqa: E402


@pytest.fixture(scope="module")
def client():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    blockchain_manager._initialized = False
    blockchain_manager._blockchain = None
    blockchain_manager.initialize()
    with TestClient(app) as c:
        yield c
    if os.path.exists("./test_verifychain.db"):
        os.remove("./test_verifychain.db")


def test_health_and_root(client):
    r = client.get("/")
    assert r.status_code == 200
    assert r.json()["version"] == "2.0.0"

    h = client.get("/health")
    assert h.status_code == 200
    assert h.json()["blockchain_valid"] is True
    assert h.json()["total_blocks"] == 1


def test_full_notarize_verify_restart_revoke_flow(client):
    # Register two users
    r1 = client.post(
        "/auth/register",
        json={"username": "alice", "email": "alice@example.com", "password": "password123"},
    )
    assert r1.status_code == 201

    r2 = client.post(
        "/auth/register",
        json={"username": "bob", "email": "bob@example.com", "password": "password123"},
    )
    assert r2.status_code == 201

    # Login
    login_a = client.post("/auth/login", data={"username": "alice", "password": "password123"})
    assert login_a.status_code == 200
    hdr_a = {"Authorization": f"Bearer {login_a.json()['access_token']}"}

    login_b = client.post("/auth/login", data={"username": "bob", "password": "password123"})
    hdr_b = {"Authorization": f"Bearer {login_b.json()['access_token']}"}

    # Zero-knowledge client-side notarization
    sample_bytes = b"Signed Employment Offer Letter - 2026"
    sample_hash = hashlib.sha256(sample_bytes).hexdigest()

    notarize = client.post(
        "/documents/notarize",
        headers=hdr_a,
        json={
            "filename": "offer_letter.pdf",
            "file_hash": sample_hash,
            "file_size": len(sample_bytes),
            "notes": "Final signed copy",
        },
    )
    assert notarize.status_code == 201
    doc = notarize.json()
    assert doc["block_index"] == 1
    assert doc["notes"] == "Final signed copy"
    assert doc["is_revoked"] is False

    # Duplicate hash rejected
    dup = client.post(
        "/documents/notarize",
        headers=hdr_a,
        json={"filename": "copy.pdf", "file_hash": sample_hash, "file_size": 10},
    )
    assert dup.status_code == 400

    # Public verify by hash & by file
    vh = client.get(f"/documents/verify-hash/{sample_hash}")
    assert vh.status_code == 200
    assert vh.json()["verified"] is True
    assert vh.json()["status"] == "authentic"

    vf = client.post("/documents/verify", files={"file": ("offer.pdf", sample_bytes, "application/pdf")})
    assert vf.status_code == 200
    assert vf.json()["verified"] is True

    # Tampered file rejected
    vt = client.post("/documents/verify", files={"file": ("offer.pdf", b"Tampered!", "application/pdf")})
    assert vt.status_code == 200
    assert vt.json()["verified"] is False
    assert vt.json()["status"] == "not_found"

    # Persistence check: BlockchainState exists in DB and survives simulated restart!
    db = SessionLocal()
    assert db.query(BlockchainState).count() == 1
    db.close()

    blockchain_manager._initialized = False
    blockchain_manager._blockchain = None
    blockchain_manager.initialize()

    vh_after_restart = client.get(f"/documents/verify-hash/{sample_hash}")
    assert vh_after_restart.status_code == 200
    assert vh_after_restart.json()["verified"] is True
    assert vh_after_restart.json()["block_index"] == 1

    # Bob cannot revoke Alice's document
    rev_forbidden = client.post(
        f"/documents/{doc['id']}/revoke",
        headers=hdr_b,
        json={"reason": "Unauthorized attempt"},
    )
    assert rev_forbidden.status_code == 403

    # Alice revokes document -> appends immutable revocation block (#2)
    rev_ok = client.post(
        f"/documents/{doc['id']}/revoke",
        headers=hdr_a,
        json={"reason": "Superseded by v2 offer"},
    )
    assert rev_ok.status_code == 200
    assert rev_ok.json()["is_revoked"] is True
    assert rev_ok.json()["revocation_block_index"] == 2

    # Public verify now shows REVOKED status
    vh_revoked = client.get(f"/documents/verify-hash/{sample_hash}")
    assert vh_revoked.json()["verified"] is False
    assert vh_revoked.json()["status"] == "revoked"
    assert vh_revoked.json()["revocation_reason"] == "Superseded by v2 offer"

    # Public blockchain search works
    search = client.get("/blockchain/blocks?q=offer_letter.pdf")
    assert search.status_code == 200
    assert len(search.json()) == 2  # original notarization + revocation block

    # Upload size limit enforced (>1MB)
    big_file = b"x" * (1024 * 1024 + 100)
    r_big = client.post(
        "/documents/upload",
        headers=hdr_a,
        files={"file": ("huge.bin", big_file, "application/octet-stream")},
    )
    assert r_big.status_code == 413


def test_genesis_and_pow_tamper_detection(client):
    assert blockchain_manager.validate() is True
    original_msg = blockchain_manager.blockchain.chain[0].data["message"]
    original_hash = blockchain_manager.blockchain.chain[0].hash

    # Tamper with Genesis block without mining
    blockchain_manager.blockchain.chain[0].data["message"] = "TAMPERED"
    blockchain_manager.blockchain.chain[0].hash = blockchain_manager.blockchain.chain[0].calculate_hash()
    assert blockchain_manager.validate() is False

    # Restore clean Genesis state
    blockchain_manager.blockchain.chain[0].data["message"] = original_msg
    blockchain_manager.blockchain.chain[0].hash = original_hash
    assert blockchain_manager.validate() is True
