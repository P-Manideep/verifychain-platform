from datetime import datetime
import hashlib
from typing import Any, BinaryIO, Dict, Optional


class DocumentService:
    """Handle document hashing and blockchain record creation."""

    @staticmethod
    def hash_file(file: BinaryIO) -> str:
        """Generate SHA-256 hash of a binary stream."""
        sha256_hash = hashlib.sha256()
        for byte_block in iter(lambda: file.read(8192), b""):
            sha256_hash.update(byte_block)
        return sha256_hash.hexdigest()

    @staticmethod
    def hash_content(content: str) -> str:
        return hashlib.sha256(content.encode()).hexdigest()

    @staticmethod
    def create_document_record(
        filename: str,
        file_hash: str,
        file_size: int,
        uploader: str,
        notes: Optional[str] = None,
    ) -> Dict[str, Any]:
        record: Dict[str, Any] = {
            "type": "document",
            "filename": filename,
            "hash": file_hash.lower(),
            "size": file_size,
            "uploader": uploader,
            "timestamp": datetime.utcnow().isoformat(),
        }
        if notes:
            record["notes"] = notes
        return record

    @staticmethod
    def create_revocation_record(
        filename: str,
        file_hash: str,
        original_block_index: int,
        revoked_by: str,
        reason: str,
    ) -> Dict[str, Any]:
        return {
            "type": "revocation",
            "filename": filename,
            "hash": file_hash.lower(),
            "original_block_index": original_block_index,
            "revoked_by": revoked_by,
            "reason": reason,
            "timestamp": datetime.utcnow().isoformat(),
        }