from functools import lru_cache

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_name: str = "Codeexpedition Internal Platform API"
    debug: bool = False

    database_url: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/company_platform"

    secret_key: str = "change-me"
    algorithm: str = "HS256"
    access_token_expire_minutes: int = 30
    refresh_token_expire_days: int = 14

    # Comma-separated browser origins allowed to call the API (e.g. local Vite dev server).
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://localhost"

    # First-time seed when no users exist (override in production via env).
    bootstrap_admin_email: str = "admin@codeexpedition.com"
    bootstrap_admin_password: str = "admin123#"
    bootstrap_admin_name: str = "Administrator"


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
