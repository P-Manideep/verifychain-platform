from datetime import datetime
from io import BytesIO
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from fastapi.concurrency import run_in_threadpool
from sqlalchemy.orm import Session

from ..auth import get_current_active_user
from ..config import settings
from ..core.blockchain_manager import blockchain_manager
from ..database import get_db
from ..models.models import Document, User
from ..schemas.schemas import (
    DocumentNotarizeRequest,
    DocumentResponse,
    DocumentRevokeRequest,
    DocumentVerifyResponse,
)
from ..services.document_service import DocumentService

router = APIRouter()

MAX_BYTES = settings.max_upload_size_mb * 1024 * 1024


def _verify_hash_against_chain(file_hash: str, db: Session) -> DocumentVerifyResponse:
    normalized_hash = file_hash.strip().lower()
    document = db.query(Document).filter(Document.file_hash == normalized_hash).first()

    if not document:
        return DocumentVerifyResponse(
            verified=False,
            status="not_found",
            message="Document fingerprint not found on the blockchain",
            file_hash=normalized_hash,
        )

    block = blockchain_manager.get_block_by_hash(document.block_hash)
    if not block or block.data.get("hash") != normalized_hash:
        return DocumentVerifyResponse(
            verified=False,
            status="invalid",
            message="Blockchain record mismatch or block missing",
            file_hash=normalized_hash,
        )

    if document.is_revoked:
        return DocumentVerifyResponse(
            verified=False,
            status="revoked",
            message="Document was authentic when notarized, but has since been REVOKED by its issuer",
            file_hash=normalized_hash,
            filename=document.filename,
            file_size=document.file_size,
            notes=document.notes,
            uploaded_at=document.uploaded_at.isoformat(),
            uploader=block.data.get("uploader"),
            block_index=block.index,
            block_hash=block.hash,
            revoked_at=document.revoked_at.isoformat() if document.revoked_at else None,
            revocation_reason=document.revocation_reason,
            revocation_block_index=document.revocation_block_index,
        )

    return DocumentVerifyResponse(
        verified=True,
        status="authentic",
        message="Document is authentic and cryptographically verified on the blockchain",
        file_hash=normalized_hash,
        filename=document.filename,
        file_size=document.file_size,
        notes=document.notes,
        uploaded_at=document.uploaded_at.isoformat(),
        uploader=block.data.get("uploader"),
        block_index=block.index,
        block_hash=block.hash,
    )


@router.post(
    "/notarize",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def notarize_document_hash(
    payload: DocumentNotarizeRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Zero-knowledge notarization: accepts client-computed SHA-256 hash without uploading file bytes."""
    normalized_hash = payload.file_hash.lower()
    existing_doc = (
        db.query(Document).filter(Document.file_hash == normalized_hash).first()
    )
    if existing_doc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="This document fingerprint is already notarized on the blockchain",
        )

    doc_data = DocumentService.create_document_record(
        filename=payload.filename,
        file_hash=normalized_hash,
        file_size=payload.file_size,
        uploader=current_user.username,
        notes=payload.notes,
    )

    block = await run_in_threadpool(blockchain_manager.add_document, doc_data)

    db_document = Document(
        filename=payload.filename,
        file_hash=normalized_hash,
        file_size=payload.file_size,
        notes=payload.notes,
        block_hash=block.hash,
        block_index=block.index,
        user_id=current_user.id,
        is_verified=True,
        is_revoked=False,
    )
    db.add(db_document)
    db.commit()
    db.refresh(db_document)
    return db_document


@router.post(
    "/upload",
    response_model=DocumentResponse,
    status_code=status.HTTP_201_CREATED,
)
async def upload_document(
    file: UploadFile = File(...),
    notes: Optional[str] = Form(default=None),
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Upload a file (capped by MAX_UPLOAD_SIZE_MB), hash it server-side, and mine onto the blockchain."""
    file_content = await file.read(MAX_BYTES + 1)
    if len(file_content) > MAX_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum server upload size of {settings.max_upload_size_mb} MB. Use client-side notarization for larger files.",
        )

    file_size = len(file_content)
    file_hash = DocumentService.hash_file(BytesIO(file_content))

    existing_doc = db.query(Document).filter(Document.file_hash == file_hash).first()
    if existing_doc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Document already exists in blockchain",
        )

    doc_data = DocumentService.create_document_record(
        filename=file.filename or "untitled",
        file_hash=file_hash,
        file_size=file_size,
        uploader=current_user.username,
        notes=notes,
    )

    block = await run_in_threadpool(blockchain_manager.add_document, doc_data)

    db_document = Document(
        filename=file.filename or "untitled",
        file_hash=file_hash,
        file_size=file_size,
        notes=notes,
        block_hash=block.hash,
        block_index=block.index,
        user_id=current_user.id,
        is_verified=True,
        is_revoked=False,
    )
    db.add(db_document)
    db.commit()
    db.refresh(db_document)
    return db_document


@router.post("/verify", response_model=DocumentVerifyResponse)
async def verify_document(
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    """Publicly verify an uploaded file against the blockchain."""
    file_content = await file.read(MAX_BYTES + 1)
    if len(file_content) > MAX_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum server upload size of {settings.max_upload_size_mb} MB. Verify by SHA-256 hash instead.",
        )

    file_hash = DocumentService.hash_file(BytesIO(file_content))
    return _verify_hash_against_chain(file_hash, db)


@router.get("/verify-hash/{file_hash}", response_model=DocumentVerifyResponse)
def verify_document_by_hash(
    file_hash: str,
    db: Session = Depends(get_db),
):
    """Publicly verify a document by its 64-character SHA-256 hash (zero-knowledge)."""
    cleaned = file_hash.strip().lower()
    if len(cleaned) != 64 or any(c not in "0123456789abcdef" for c in cleaned):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid SHA-256 hash format (must be 64 hexadecimal characters)",
        )
    return _verify_hash_against_chain(cleaned, db)


@router.get("/my-documents", response_model=List[DocumentResponse])
def get_my_documents(
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Get current user's notarized documents (newest first)."""
    return (
        db.query(Document)
        .filter(Document.user_id == current_user.id)
        .order_by(Document.uploaded_at.desc())
        .all()
    )


@router.post("/{document_id}/revoke", response_model=DocumentResponse)
async def revoke_document(
    document_id: int,
    payload: DocumentRevokeRequest,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Revoke a notarized document by appending an immutable revocation block to the chain."""
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    if document.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Only the document owner can revoke it",
        )
    if document.is_revoked:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Document is already revoked",
        )

    revocation_data = DocumentService.create_revocation_record(
        filename=document.filename,
        file_hash=document.file_hash,
        original_block_index=document.block_index,
        revoked_by=current_user.username,
        reason=payload.reason,
    )
    revocation_block = await run_in_threadpool(
        blockchain_manager.add_document, revocation_data
    )

    document.is_revoked = True
    document.revoked_at = datetime.utcnow()
    document.revocation_reason = payload.reason
    document.revocation_block_index = revocation_block.index
    db.commit()
    db.refresh(document)
    return document


@router.get("/{document_id}", response_model=DocumentResponse)
def get_document(
    document_id: int,
    current_user: User = Depends(get_current_active_user),
    db: Session = Depends(get_db),
):
    """Get document by ID (owner only)."""
    document = db.query(Document).filter(Document.id == document_id).first()
    if not document:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Document not found",
        )
    if document.user_id != current_user.id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not authorized to access this document",
        )
    return document