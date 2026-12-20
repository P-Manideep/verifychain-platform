from datetime import datetime
from typing import Any, Dict, Optional
from pydantic import BaseModel, EmailStr, Field


# User Schemas
class UserBase(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr


class UserCreate(UserBase):
    password: str = Field(..., min_length=6, max_length=72)


class UserLogin(BaseModel):
    username: str
    password: str


class User(UserBase):
    id: int
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str


class TokenData(BaseModel):
    username: Optional[str] = None


# Document Schemas
class DocumentNotarizeRequest(BaseModel):
    filename: str = Field(..., min_length=1, max_length=255)
    file_hash: str = Field(..., pattern=r"^[a-fA-F0-9]{64}$")
    file_size: int = Field(..., ge=0)
    notes: Optional[str] = Field(default=None, max_length=500)


class DocumentRevokeRequest(BaseModel):
    reason: str = Field(..., min_length=3, max_length=500)


class DocumentResponse(BaseModel):
    id: int
    filename: str
    file_hash: str
    file_size: int
    notes: Optional[str] = None
    block_hash: Optional[str] = None
    block_index: Optional[int] = None
    uploaded_at: datetime
    is_verified: bool
    is_revoked: bool = False
    revoked_at: Optional[datetime] = None
    revocation_reason: Optional[str] = None
    revocation_block_index: Optional[int] = None

    class Config:
        from_attributes = True


class DocumentVerifyResponse(BaseModel):
    verified: bool
    status: str  # "authentic" | "revoked" | "not_found" | "invalid"
    message: str
    file_hash: str
    filename: Optional[str] = None
    file_size: Optional[int] = None
    notes: Optional[str] = None
    uploaded_at: Optional[str] = None
    uploader: Optional[str] = None
    block_index: Optional[int] = None
    block_hash: Optional[str] = None
    revoked_at: Optional[str] = None
    revocation_reason: Optional[str] = None
    revocation_block_index: Optional[int] = None


# Blockchain Schemas
class BlockResponse(BaseModel):
    index: int
    timestamp: str
    data: Dict[str, Any]
    previous_hash: str
    hash: str
    nonce: int


class BlockchainInfo(BaseModel):
    total_blocks: int
    difficulty: int
    latest_block_hash: str
    is_valid: bool