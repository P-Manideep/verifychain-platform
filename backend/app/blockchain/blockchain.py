from datetime import datetime
from typing import Any, Dict, List, Optional
import json

from .block import Block


class Blockchain:
    """Proof-of-Work blockchain with full Genesis & PoW validation and serialization."""

    def __init__(self, difficulty: int = 4, auto_create_genesis: bool = True):
        self.chain: List[Block] = []
        self.difficulty = difficulty
        self.pending_transactions: List[Dict[str, Any]] = []

        if auto_create_genesis:
            self.create_genesis_block()

    def create_genesis_block(self) -> None:
        """Create and mine the genesis block."""
        genesis_block = Block(
            index=0,
            timestamp=datetime.utcnow().isoformat(),
            data={"type": "genesis", "message": "VerifyChain Genesis Block"},
            previous_hash="0",
        )
        genesis_block.mine_block(self.difficulty)
        self.chain = [genesis_block]

    def get_latest_block(self) -> Block:
        return self.chain[-1]

    def add_block(self, data: Dict[str, Any]) -> Block:
        """Mine and append a new block to the chain."""
        new_block = Block(
            index=len(self.chain),
            timestamp=datetime.utcnow().isoformat(),
            data=data,
            previous_hash=self.get_latest_block().hash,
        )
        new_block.mine_block(self.difficulty)
        self.chain.append(new_block)
        return new_block

    def is_chain_valid(self) -> bool:
        """Verify every block (including Genesis), its PoW prefix, and previous_hash links."""
        if not self.chain:
            return False

        target = "0" * self.difficulty

        # Validate Genesis block (#0)
        genesis = self.chain[0]
        if (
            genesis.index != 0
            or genesis.previous_hash != "0"
            or not genesis.is_valid()
            or not genesis.hash.startswith(target)
        ):
            return False

        # Validate all subsequent blocks
        for i in range(1, len(self.chain)):
            current_block = self.chain[i]
            previous_block = self.chain[i - 1]

            if current_block.index != i:
                return False
            if not current_block.is_valid():
                return False
            if not current_block.hash.startswith(target):
                return False
            if current_block.previous_hash != previous_block.hash:
                return False

        return True

    def get_block_by_index(self, index: int) -> Optional[Block]:
        if 0 <= index < len(self.chain):
            return self.chain[index]
        return None

    def get_block_by_hash(self, block_hash: str) -> Optional[Block]:
        for block in self.chain:
            if block.hash == block_hash:
                return block
        return None

    def get_blocks(self, limit: int = 20, offset: int = 0) -> List[Block]:
        """Return newest blocks first with safe pagination."""
        total = len(self.chain)
        if offset >= total or limit <= 0:
            return []
        end = total - offset
        start = max(0, end - limit)
        return list(reversed(self.chain[start:end]))

    def search_blocks(self, query: str, limit: int = 50) -> List[Block]:
        """Search blocks by index, hash, filename, uploader, or payload text."""
        q = query.strip().lower()
        if not q:
            return self.get_blocks(limit=limit, offset=0)

        matches: List[Block] = []
        for block in reversed(self.chain):
            haystack = json.dumps(block.to_dict()).lower()
            if q in haystack or str(block.index) == q:
                matches.append(block)
                if len(matches) >= limit:
                    break
        return matches

    def to_dict(self) -> Dict[str, Any]:
        return {
            "length": len(self.chain),
            "difficulty": self.difficulty,
            "chain": [block.to_dict() for block in self.chain],
        }

    @classmethod
    def from_dict(cls, payload: Dict[str, Any]) -> "Blockchain":
        difficulty = int(payload.get("difficulty", 4))
        instance = cls(difficulty=difficulty, auto_create_genesis=False)
        raw_chain = payload.get("chain", [])
        instance.chain = [Block.from_dict(b) for b in raw_chain]
        if not instance.chain:
            instance.create_genesis_block()
        return instance

    def get_chain_info(self) -> Dict[str, Any]:
        return {
            "total_blocks": len(self.chain),
            "difficulty": self.difficulty,
            "latest_block_hash": self.get_latest_block().hash,
            "is_valid": self.is_chain_valid(),
        }