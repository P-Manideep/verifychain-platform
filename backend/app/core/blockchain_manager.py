from datetime import datetime
import json
import threading
from typing import Any, Dict, List, Optional

from ..blockchain.block import Block
from ..blockchain.blockchain import Blockchain
from ..config import settings
from ..database import SessionLocal
from ..models.models import BlockchainState


class BlockchainManager:
    """Thread-safe singleton manager that persists blockchain state to the database."""

    _instance = None
    _lock = threading.RLock()

    def __new__(cls):
        if cls._instance is None:
            with cls._lock:
                if cls._instance is None:
                    cls._instance = super().__new__(cls)
                    cls._instance._blockchain = None
                    cls._instance._initialized = False
        return cls._instance

    def initialize(self) -> None:
        """Load persisted blockchain from DB, or create & persist Genesis block."""
        with self._lock:
            db = SessionLocal()
            try:
                state = (
                    db.query(BlockchainState)
                    .order_by(BlockchainState.id.desc())
                    .first()
                )
                if state and state.chain_data:
                    payload = json.loads(state.chain_data)
                    self._blockchain = Blockchain.from_dict(payload)
                else:
                    self._blockchain = Blockchain(
                        difficulty=settings.blockchain_difficulty
                    )
                    self._persist_unlocked(db)
                self._initialized = True
            finally:
                db.close()

    def _ensure_initialized(self) -> None:
        if not self._initialized or self._blockchain is None:
            self.initialize()

    def _persist_unlocked(self, db=None) -> None:
        own_session = db is None
        if own_session:
            db = SessionLocal()
        try:
            serialized = json.dumps(self._blockchain.to_dict())
            state = db.query(BlockchainState).order_by(BlockchainState.id.asc()).first()
            if state is None:
                state = BlockchainState(
                    chain_data=serialized,
                    last_updated=datetime.utcnow(),
                )
                db.add(state)
            else:
                state.chain_data = serialized
                state.last_updated = datetime.utcnow()
            db.commit()
        finally:
            if own_session:
                db.close()

    @property
    def blockchain(self) -> Blockchain:
        self._ensure_initialized()
        return self._blockchain

    def add_document(self, document_data: Dict[str, Any]) -> Block:
        """Mine a new block under lock and persist immediately to DB."""
        with self._lock:
            self._ensure_initialized()
            block = self._blockchain.add_block(document_data)
            self._persist_unlocked()
            return block

    def get_info(self) -> Dict[str, Any]:
        with self._lock:
            self._ensure_initialized()
            return self._blockchain.get_chain_info()

    def get_blocks(self, limit: int = 20, offset: int = 0) -> List[Block]:
        with self._lock:
            self._ensure_initialized()
            return self._blockchain.get_blocks(limit, offset)

    def search_blocks(self, query: str, limit: int = 50) -> List[Block]:
        with self._lock:
            self._ensure_initialized()
            return self._blockchain.search_blocks(query, limit)

    def get_block_by_index(self, index: int) -> Optional[Block]:
        with self._lock:
            self._ensure_initialized()
            return self._blockchain.get_block_by_index(index)

    def get_block_by_hash(self, block_hash: str) -> Optional[Block]:
        with self._lock:
            self._ensure_initialized()
            return self._blockchain.get_block_by_hash(block_hash)

    def validate(self) -> bool:
        with self._lock:
            self._ensure_initialized()
            return self._blockchain.is_chain_valid()


blockchain_manager = BlockchainManager()