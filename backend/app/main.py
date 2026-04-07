from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.auth.router import router as auth_router
from app.bootstrap import run_bootstrap
from app.core.config import settings
from app.hr.router import router as hr_router
from app.inventory.router import router as inventory_router
from app.leave_management.router import router as leave_router
from app.platform.router import router as platform_router
from app.users.router import router as users_router


def _cors_origin_list() -> list[str]:
    return [o.strip() for o in settings.cors_origins.split(",") if o.strip()]


@asynccontextmanager
async def lifespan(_: FastAPI):
    await run_bootstrap()
    yield


def create_app() -> FastAPI:
    app = FastAPI(title=settings.app_name, debug=settings.debug, lifespan=lifespan)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=_cors_origin_list(),
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(auth_router, prefix="/api/v1/auth", tags=["auth"])
    app.include_router(platform_router, prefix="/api/v1/platform", tags=["platform"])
    app.include_router(hr_router, prefix="/api/v1/hr", tags=["hr"])
    app.include_router(users_router, prefix="/api/v1/users", tags=["users"])
    app.include_router(leave_router, prefix="/api/v1/leave", tags=["leave"])
    app.include_router(inventory_router, prefix="/api/v1/inventory", tags=["inventory"])

    @app.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    return app


app = create_app()
