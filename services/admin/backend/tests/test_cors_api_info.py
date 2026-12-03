"""The open API answers browsers only from the sites in API_ALLOWED_ORIGINS; the site shows that list to managers."""

import httpx

from admin_api.core.cors import parse_origins
from admin_api.main import create_app
from tests.conftest import CSRF, register

ALLOWED = "https://portal.example.com"
FOREIGN = "https://evil.example.net"
PREFLIGHT = {"Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "x-api-key,content-type"}


def client_for(env, **overrides) -> httpx.AsyncClient:
    """The app as started with these settings (the core reads the same ones)."""
    env.core.settings = env.settings.model_copy(update=overrides)
    app = create_app(env.core.settings, core=env.core)
    app.state.core = env.core
    return httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="https://api.test")


def test_parse_origins_trims_spaces_and_slashes():
    assert parse_origins(" https://a.ru/ ,, https://b.ru:8443 ") == ["https://a.ru", "https://b.ru:8443"]
    assert parse_origins("") == []


async def test_v1_preflight_allowed_only_for_listed_sites(env):
    async with client_for(env, api_allowed_origins=f"{ALLOWED}/, https://crm.example.com") as c:
        ok = await c.options("/v1/projects", headers={"Origin": ALLOWED, **PREFLIGHT})
        assert ok.status_code == 200
        assert ok.headers["access-control-allow-origin"] == ALLOWED
        assert "x-api-key" in ok.headers["access-control-allow-headers"].lower()
        assert "access-control-allow-credentials" not in ok.headers  # the API never takes cookies

        bad = await c.options("/v1/projects", headers={"Origin": FOREIGN, **PREFLIGHT})
        assert bad.status_code == 400 and "access-control-allow-origin" not in bad.headers

        # the real request from an allowed site can be read by its page; a foreign page gets no permission
        r = await c.get("/v1/projects", headers={"Origin": ALLOWED, **env.h})
        assert r.status_code == 200 and r.headers["access-control-allow-origin"] == ALLOWED
        r = await c.get("/v1/projects", headers={"Origin": FOREIGN, **env.h})
        assert "access-control-allow-origin" not in r.headers


async def test_v1_closed_to_browsers_by_default_and_site_rules_stay_separate(env):
    async with client_for(env, cors_origins="http://localhost:5173") as c:
        # the dev site origin opens the site API (with cookies) but not the open API
        site = await c.options("/panel/api/me", headers={"Origin": "http://localhost:5173",
                                                         "Access-Control-Request-Method": "GET"})
        assert site.status_code == 200 and site.headers["access-control-allow-credentials"] == "true"
        api = await c.options("/v1/projects", headers={"Origin": "http://localhost:5173", **PREFLIGHT})
        assert api.status_code == 400
        # servers send no Origin: CORS does not touch them, the key decides
        assert (await c.get("/v1/projects", headers=env.h)).status_code == 200
        assert (await c.get("/v1/projects")).status_code == 401


async def test_api_info_for_managers(env):
    async with client_for(env, api_allowed_origins=ALLOWED, api_rate_per_minute=120) as c:
        r = await c.get("/panel/api/api-info")
        assert r.status_code == 401
        await register(c, "olga")
        pid = (await c.post("/panel/api/projects", headers=CSRF, json={"name": "Кадры"})).json()["project"]["id"]
        info = (await c.get("/panel/api/api-info")).json()
        assert info == {"base_url": "https://api.test/v1", "project_id": pid, "allowed_origins": [ALLOWED],
                        "rate_per_minute": 120}
