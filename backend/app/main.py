from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .config import settings
from .core.blockchain_manager import blockchain_manager
from .database import Base, engine
from .models.models import BlockchainState, Document, User  # noqa: F401
from .routes import auth_routes, blockchain_routes, document_routes

# Ensure database tables exist
Base.metadata.create_all(bind=engine)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Startup and shutdown lifecycle hooks."""
    blockchain_manager.initialize()
    print(f"VerifyChain Backend v{settings.app_version} started.")
    print(f"Loaded blockchain with {len(blockchain_manager.blockchain.chain)} block(s).")
    yield
    print("VerifyChain Backend shutting down.")


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Zero-Knowledge Blockchain Document Notarization & Verification Platform",
    lifespan=lifespan,
)

# Env-based CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_routes.router, prefix="/auth", tags=["Authentication"])
app.include_router(document_routes.router, prefix="/documents", tags=["Documents"])
app.include_router(blockchain_routes.router, prefix="/blockchain", tags=["Blockchain"])


@app.get("/")
def root():
    return {
        "message": "VerifyChain API",
        "version": settings.app_version,
        "blockchain_info": blockchain_manager.get_info(),
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy",
        "version": settings.app_version,
        "blockchain_valid": blockchain_manager.validate(),
        "total_blocks": len(blockchain_manager.blockchain.chain),
    }