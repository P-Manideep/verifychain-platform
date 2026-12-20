from typing import List, Optional
from fastapi import APIRouter, HTTPException, Query, status

from ..core.blockchain_manager import blockchain_manager
from ..schemas.schemas import BlockResponse, BlockchainInfo

router = APIRouter()


@router.get("/info", response_model=BlockchainInfo)
def get_blockchain_info():
    """Get public blockchain metadata and integrity status."""
    return blockchain_manager.get_info()


@router.get("/blocks", response_model=List[BlockResponse])
def get_blocks(
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    q: Optional[str] = Query(default=None, description="Search by filename, hash, uploader, or block index"),
):
    """Get blocks with pagination or search query (newest first)."""
    if q and q.strip():
        blocks = blockchain_manager.search_blocks(q, limit=limit)
    else:
        blocks = blockchain_manager.get_blocks(limit, offset)
    return [block.to_dict() for block in blocks]


@router.get("/block/{index}", response_model=BlockResponse)
def get_block_by_index(index: int):
    """Get a single block by index."""
    block = blockchain_manager.get_block_by_index(index)
    if not block:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Block not found",
        )
    return block.to_dict()


@router.get("/validate")
def validate_blockchain():
    """Validate the entire blockchain (including Genesis and PoW targets)."""
    is_valid = blockchain_manager.validate()
    return {
        "is_valid": is_valid,
        "message": "Blockchain is valid" if is_valid else "Blockchain integrity compromised",
        "total_blocks": len(blockchain_manager.blockchain.chain),
    }