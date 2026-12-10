"""Operator CLI: integrations are created by the platform operator, never through the public API.

    python -m admin_api.cli integration-create <slug> "<Name>"     → prints the key once
    python -m admin_api.cli integration-rotate <slug>              → new key, the old one stops working
    python -m admin_api.cli integration-revoke <slug>
    python -m admin_api.cli integration-list
    python -m admin_api.cli demo-project-create "<Name>" <owner_login>
        → a project for the «Демо» button owned by an existing site account; prints DEMO_PROJECT_ID.
          The owner fills it on the site (documents, sections, members…); visitors work in it as admins.
"""

from __future__ import annotations

import asyncio
import sys

from sqlalchemy import select

from .core.config import get_settings
from .core.runtime import build_core
from .db import session as db
from .db.models import Integration, SiteUser
from .services import accounts, integrations, projects


async def _run(argv: list[str]) -> int:
    db.init_engine(get_settings().database_url)
    try:
        async with db.sessionmaker()() as s:
            cmd = argv[0] if argv else ""
            if cmd == "integration-create" and len(argv) == 3:
                integ, key = await integrations.create(s, argv[1], argv[2])
                await s.commit()
                print(f"integration {integ.slug} created\nX-Api-Key: {key}\n(the key is shown once)")
            elif cmd in ("integration-rotate", "integration-revoke") and len(argv) == 2:
                integ = await s.scalar(select(Integration).where(Integration.slug == argv[1]))
                if integ is None:
                    print("no such integration", file=sys.stderr)
                    return 1
                if cmd == "integration-rotate":
                    key = await integrations.rotate_key(s, integ)
                    await s.commit()
                    print(f"X-Api-Key: {key}")
                else:
                    await integrations.revoke(s, integ)
                    print("revoked")
            elif cmd == "demo-project-create" and len(argv) == 3:
                return await _demo_project_create(s, argv[1], argv[2])
            elif cmd == "integration-list":
                for i in (await s.scalars(select(Integration).order_by(Integration.id))).all():
                    state = "revoked" if i.revoked_at else "active"
                    print(f"{i.slug}\t{i.name}\t{i.key_prefix}…\t{state}\twebhook={i.webhook_url or '-'}")
            else:
                print(__doc__)
                return 2
    finally:
        await db.dispose()
    return 0


async def _demo_project_create(s, name: str, owner_login: str) -> int:
    user = await s.scalar(select(SiteUser).where(SiteUser.login == projects.check_login(owner_login)))
    if user is None:
        print(f"no site account {owner_login!r}: register it on the site first", file=sys.stderr)
        return 1
    core = build_core(get_settings())
    try:
        integ = await accounts._site_integration(core, s)
        project, code, _ = await projects.create_project(core, s, integ, name, accounts.site_external_id(user),
                                                         user.login, user.login, issue_link=False)
        owner = await projects.find_member(s, project, accounts.site_external_id(user))
        owner.account.user_id = user.id
        await s.commit()
    finally:
        await core.close()
    print(f"demo project {project.name!r} created, owner {user.login}\n"
          f"DEMO_ENABLED=true\nDEMO_PROJECT_ID={project.public_id}\n(project code: {code})")
    return 0


if __name__ == "__main__":
    raise SystemExit(asyncio.run(_run(sys.argv[1:])))
