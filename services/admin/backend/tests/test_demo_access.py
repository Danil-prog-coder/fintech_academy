"""«Демо»: one click signs a visitor in under the shared demo account, straight into the ready demo project."""

from tests.conftest import CSRF, PW, new_client, register


async def _demo_project(env) -> str:
    await register(env.client, "olga")
    r = await env.client.post("/panel/api/projects", headers=CSRF, json={"name": "Демо-проект"})
    return r.json()["project"]["id"]


async def test_demo_is_off_by_default(env):
    assert (await env.client.get("/panel/api/auth/demo")).json() == {"enabled": False}
    r = await env.client.post("/panel/api/auth/demo", headers=CSRF)
    assert r.status_code == 404 and r.json()["code"] == "demo_disabled"


async def test_demo_opens_the_ready_project_as_an_admin(env):
    pid = await _demo_project(env)
    env.settings.demo_enabled, env.settings.demo_project_id = True, pid
    assert (await env.client.get("/panel/api/auth/demo")).json() == {"enabled": True}

    async with new_client(env) as guest, new_client(env) as second:
        me = (await guest.post("/panel/api/auth/demo", headers=CSRF)).json()
        assert me["demo"] is True and me["role"] == "admin" and me["project"]["id"] == pid
        # straight into the project: the panel pages work at once
        assert (await guest.get("/panel/api/documents")).status_code == 200
        assert (await guest.get("/panel/api/stats")).status_code == 200
        # the owner's settings and other projects stay closed
        assert (await guest.get("/panel/api/project/code")).status_code == 403
        for method, url, body in [("POST", "/panel/api/projects", {"name": "Моё"}),
                                  ("POST", "/panel/api/projects/join", {"project_code": "x"}),
                                  ("PATCH", f"/panel/api/projects/{pid}", {"name": "Чужое"})]:
            r = await guest.request(method, url, headers=CSRF, json=body)
            assert r.status_code == 403 and r.json()["code"] == "demo_restricted", (url, r.text)
        r = await guest.delete(f"/panel/api/projects/{pid}", headers=CSRF)
        assert r.json()["code"] == "demo_restricted"

        # a second visitor gets the same account and project; one member in the project, not one per visitor
        me2 = (await second.post("/panel/api/auth/demo", headers=CSRF)).json()
        assert me2["project"]["id"] == pid and me2["external_id"] == me["external_id"]
        members = (await env.client.get("/panel/api/members")).json()["members"]
        assert sum(1 for m in members if m["external_id"] == me["external_id"]) == 1
        # logging out one visitor does not end the other's session
        assert (await guest.post("/panel/api/auth/logout", headers=CSRF)).status_code == 204
        assert (await second.get("/panel/api/me")).json()["project"]["id"] == pid

    # the demo account has no usable password, and its login cannot be taken
    r = await env.client.post("/panel/api/auth/login", json={"login": "demo", "password": PW})
    assert r.status_code == 401
    async with new_client(env) as other:
        r = await other.post("/panel/api/auth/register", headers=CSRF, json={"login": "demo", "password": PW})
        assert r.status_code == 409


async def test_demo_returns_to_the_project_after_being_removed(env):
    pid = await _demo_project(env)
    env.settings.demo_enabled, env.settings.demo_project_id = True, pid
    async with new_client(env) as guest:
        me = (await guest.post("/panel/api/auth/demo", headers=CSRF)).json()
        r = await env.client.delete(f"/panel/api/members/{me['external_id']}", headers=CSRF)
        assert r.status_code == 204, r.text
        me = (await guest.post("/panel/api/auth/demo", headers=CSRF)).json()
        assert me["project"]["id"] == pid and me["role"] == "admin"


async def test_demo_with_a_missing_project_stays_hidden(env):
    env.settings.demo_enabled, env.settings.demo_project_id = True, "nope0000"
    assert (await env.client.get("/panel/api/auth/demo")).json() == {"enabled": False}


async def test_demo_creates_its_own_project_when_none_is_set(env):
    """After a deploy with DEMO_ENABLED and no DEMO_PROJECT_ID the button works at once: the project is created."""
    env.settings.demo_enabled = True
    assert (await env.client.get("/panel/api/auth/demo")).json() == {"enabled": True}
    async with new_client(env) as guest, new_client(env) as second:
        me = (await guest.post("/panel/api/auth/demo", headers=CSRF)).json()
        assert me["project"]["name"] == "Fintech Academy — демо" and me["role"] == "admin" and me["demo"] is True
        assert (await guest.get("/panel/api/documents")).status_code == 200
        # one project for everybody, not a new one per visitor
        me2 = (await second.post("/panel/api/auth/demo", headers=CSRF)).json()
        assert me2["project"]["id"] == me["project"]["id"]
    # nobody signs in as its owner with a password, and the service logins cannot be registered
    async with new_client(env) as other:
        for login in ("demo", "demo-owner"):
            r = await other.post("/panel/api/auth/register", headers=CSRF, json={"login": login, "password": PW})
            assert r.status_code == 409, login
