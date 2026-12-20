from typing import List
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # App
    app_name: str = "VerifyChain"
    app_version: str = "2.0.0"
    debug: bool = False

    # Database
    database_url: str = "sqlite:///./verifychain.db"

    # Security
    secret_key: str = "dev-only-insecure-secret-key-change-in-production-32chars"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 60

    # CORS (comma-separated origins)
    allowed_origins: str = "http://localhost:5173,http://localhost:3000"

    # Limits & Blockchain
    max_upload_size_mb: int = 20
    blockchain_difficulty: int = 4

    @property
    def cors_origins_list(self) -> List[str]:
        return [
            origin.strip().rstrip("/")
            for origin in self.allowed_origins.split(",")
            if origin.strip()
        ]

    class Config:
        env_file = ".env"
        extra = "ignore"


settings = Settings()