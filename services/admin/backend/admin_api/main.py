"""Admin service: the platform core.

* `/v1/*` — open API for integrations (X-Api-Key);
* `/panel/api/*` — API of the site for owners, admins and support (cookie session);
* `/v1/public/rag/documents/*`, `/jira/webhook/*` — signed public entry points;
* background workers: webhook delivery, the Jira mirror, following indexing jobs.
The RAG service is reachable only from here.
"""

from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI
from sqlalchemy import text

from . import __version__
from .api import panel, public, v1
from .core import errors
from .core.config import Settings, get_settings
from .core.cors import SplitCors, parse_origins
from .core.runtime import Core, build_core
from .db import session as db
from .services import accounts, docs, escalations, events, integrations
from .services.rag import RagError, RagUnavailable

log = logging.getLogger("admin_api")


async def _worker(core: Core, name: str, fn, interval: float) -> None:
    while True:
        try:
            async with db.sessionmaker()() as session:
                await fn(core, session)
        except asyncio.CancelledError:
            raise
        except Exception:  # noqa: BLE001  (a worker never dies; the next pass retries)
            log.exception("worker %s failed", name)
        await asyncio.sleep(interval)


async def _seed_demo_docs(core: Core, attempts: int = 120, pause_s: float = 30.0) -> None:
    """The demo project gets the documentation of Solutions once the RAG is up (it may start later than admin)."""
    for _ in range(attempts):
        try:
            async with db.sessionmaker()() as session:
                if await docs.seed_demo_docs(core, session):
                    return
        except asyncio.CancelledError:
            raise
        except Exception as e:  # noqa: BLE001 — RAG not ready yet: try again later
            log.warning("demo docs: not uploaded yet (%s)", e)
        await asyncio.sleep(pause_s)


def create_app(settings: Settings | None = None, core: Core | None = None) -> FastAPI:
    settings = settings or get_settings()
    logging.basicConfig(level=settings.log_level, format="%(asctime)s %(levelname)s %(name)s: %(message)s")

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        if db._engine is None:
            db.init_engine(settings.database_url)
        app.state.core = core or build_core(settings)
        if settings.bootstrap_integrations:
            async with db.sessionmaker()() as session:
                await integrations.bootstrap(session, settings.bootstrap_integrations)
        if settings.demo_enabled:
            try:  # the «Демо» button works right after a deploy: its project is created here if it is missing
                async with db.sessionmaker()() as session:
                    demo = await accounts.ensure_demo_project(app.state.core, session)
                    log.info("demo project: %s", demo.public_id if demo else "not found")
            except Exception:  # noqa: BLE001 — demo must never stop the service from starting
                log.exception("demo project: not created")
        tasks = []
        if settings.workers_enabled and settings.demo_enabled:
            tasks.append(asyncio.create_task(_seed_demo_docs(app.state.core)))
        if settings.workers_enabled:
            c = app.state.core
            tasks += [asyncio.create_task(_worker(c, "webhooks", events.deliver_pending, settings.worker_interval_s)),
                     asyncio.create_task(_worker(c, "jira", escalations.jira_pass, settings.worker_interval_s * 2)),
                     asyncio.create_task(_worker(c, "index-jobs", docs.follow_jobs, settings.worker_interval_s * 3))]
        yield
        for t in tasks:
            t.cancel()
        for t in tasks:
            with suppress(asyncio.CancelledError):
                await t
        await app.state.core.close()

    app = FastAPI(title="Platform core (admin)", version=__version__, lifespan=lifespan,
                  description="Открытый API для интеграций, сайт для владельцев, админов и ТП. Контракт: docs/API.md")
    errors.install(app)
    app.add_middleware(SplitCors, api_origins=parse_origins(settings.api_allowed_origins),
                       site_origins=parse_origins(settings.cors_origins))
    app.include_router(v1.router)
    app.include_router(panel.router)
    app.include_router(public.router)

    @app.get("/health", tags=["service"])
    async def health() -> dict:
        out = {"status": "ok", "version": __version__}
        try:
            async with db.sessionmaker()() as session:
                await session.execute(text("select 1"))
            out["database"] = "ok"
        except Exception:  # noqa: BLE001
            out["database"], out["status"] = "error", "degraded"
        try:
            # bounded: an absent RAG (e.g. the stack started without llm) must not stall the container's healthcheck —
            # resolving a missing host alone takes ~4 s in Docker's DNS, as long as the healthcheck waits
            rag = await asyncio.wait_for(app.state.core.rag.health(), timeout=2.0)
            out["rag"] = rag.get("status", "ok")
        except (RagError, RagUnavailable, TimeoutError):
            out["rag"], out["status"] = "unavailable", "degraded"
        return out

    return app


def app_factory() -> FastAPI:  # uvicorn admin_api.main:app_factory --factory
    return create_app()
