"""CORS split by path: the open API and the site get different rules.

* `/v1/*` — only the sites listed in `API_ALLOWED_ORIGINS` may call it from a browser, without cookies. Every `/v1`
  call carries `X-Api-Key`, a non-simple header, so a browser always asks a preflight first: a site outside the list
  gets no permission and its request never leaves the browser.
* everything else (the site API `/panel/api`) — `CORS_ORIGINS`, the dev setup where the site runs on its own port.
* `/v1/public/*` — signed document links opened by navigation; no CORS needed, the site rules apply.

CORS binds browsers only: a server or curl ignores it. The key stays the real access control.
"""

from __future__ import annotations

from starlette.middleware.cors import CORSMiddleware
from starlette.types import ASGIApp, Receive, Scope, Send

API_METHODS = ["GET", "POST", "PUT", "DELETE"]
API_HEADERS = ["X-Api-Key", "Content-Type"]


def parse_origins(value: str) -> list[str]:
    """`"https://a.ru, https://b.ru/"` → `["https://a.ru", "https://b.ru"]` (a browser sends Origin without a slash)."""
    return [o.strip().rstrip("/") for o in value.split(",") if o.strip()]


def is_api_path(path: str) -> bool:
    return (path == "/v1" or path.startswith("/v1/")) and not path.startswith("/v1/public/")


class SplitCors:
    def __init__(self, app: ASGIApp, api_origins: list[str], site_origins: list[str]) -> None:
        # with an empty list the API middleware still runs: it refuses every cross-site browser call
        self.api = CORSMiddleware(app, allow_origins=api_origins, allow_methods=API_METHODS, allow_headers=API_HEADERS,
                                  allow_credentials=False, expose_headers=["Retry-After"], max_age=600)
        self.site: ASGIApp = (CORSMiddleware(app, allow_origins=site_origins, allow_credentials=True,
                                             allow_methods=["*"], allow_headers=["*"]) if site_origins else app)

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] == "http" and is_api_path(scope["path"]):
            await self.api(scope, receive, send)
        else:
            await self.site(scope, receive, send)
