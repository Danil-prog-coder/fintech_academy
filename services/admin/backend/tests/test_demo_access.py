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


async def test_an_integration_puts_its_demo_user_into_the_demo_project(env):
    """The mail demo («Тестовый доступ») lands in the same demo project as the site's «Демо» button."""
    r = await env.client.post("/v1/demo/join", headers=env.h, json={"external_id": "mail:1"})
    assert r.status_code == 404 and r.json()["code"] == "demo_disabled"
    env.settings.demo_enabled = True
    r = await env.client.post("/v1/demo/join", headers=env.h, json={"external_id": "mail:1", "display_name": "Жюри"})
    assert r.status_code == 200, r.text
    pid = r.json()["project"]["id"]
    assert r.json()["member"]["role"] == "admin"
    # again — nothing changes; the site's button opens the same project
    assert (await env.client.post("/v1/demo/join", headers=env.h, json={"external_id": "mail:1"})).json()["project"]["id"] == pid
    async with new_client(env) as guest:
        assert (await guest.post("/panel/api/auth/demo", headers=CSRF)).json()["project"]["id"] == pid
    # another integration does not get into it
    r = await env.client.post("/v1/demo/join", headers=env.hb, json={"external_id": "x:1"})
    assert r.status_code == 404


async def test_demo_project_gets_the_solutions_documentation(env):
    from admin_api.db import session as db
    from admin_api.services import docs

    env.settings.demo_enabled = True
    async with db.sessionmaker()() as s:
        assert await docs.seed_demo_docs(env.core, s) is True
    uploads = [c for c in env.rag.calls if c[0] == "POST" and c[1] == "/documents"]
    assert len(uploads) == 1
    sent = uploads[0][5].decode("utf-8", "replace")
    names = sorted(p.name for p in docs.DEMO_KB.glob("*.md"))
    assert names and all(n in sent for n in names)
    # it is Solutions documentation, not anybody else's
    for p in docs.DEMO_KB.glob("*.md"):
        text = p.read_text().lower()
        assert "solutions" in text and "барс" not in text and "bars" not in text and "innopolis" not in text, p.name
