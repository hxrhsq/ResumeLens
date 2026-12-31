"""Request-level security policy for the ResumeLens API.

ResumeLens is local-first and ships without user accounts, so the default policy
is network- and origin-based:

* **Origin guard** - any request that carries an ``Origin`` header from outside
  the allow-list is rejected with 403. This closes the cross-site read *and* the
  "simple request" write (e.g. ``multipart/form-data`` uploads that skip the
  CORS preflight) that ``allow_origins=["*"]`` used to allow.
* **Local-only by default** - without a token, only loopback / private-network
  clients (which includes the Docker bridge used by the ``web`` service) may
  call the API.
* **Optional shared token** - set ``RESUMELENS_API_TOKEN`` to require
  ``Authorization: Bearer <token>`` (or ``X-API-Token``) on every route except
  ``/api/health``. This is the only supported way to expose the service beyond
  the machine it runs on.
* **Hard body ceiling** - a declared ``Content-Length`` above the limit is
  rejected before the body is read; chunked uploads are buffered up to the same
  limit.

Environment variables
---------------------
``RESUMELENS_API_TOKEN``
    Shared secret required on every request except ``/api/health``.
``RESUMELENS_HISTORY_REQUIRE_TOKEN``
    ``1`` to require the token for ``/api/history*`` even in local-only mode
    (history payloads contain resume text and the reversible PII vault). If no
    token is configured, history is disabled with 503.
``RESUMELENS_CORS_ORIGINS``
    Comma-separated origin allow-list. Default: any ``http(s)://localhost``,
    ``127.0.0.1`` or ``[::1]`` origin on any port.
``RESUMELENS_MAX_BODY_MB``
    Request body ceiling in MiB (default 12).
``RESUMELENS_MAX_PDF_MB``
    PDF upload ceiling in MiB (default 10).
"""

from __future__ import annotations

import hmac
import ipaddress
import json
import os
from typing import Any, Awaitable, Callable, Dict, List, MutableMapping, Optional, Tuple
from urllib.parse import urlsplit

ASGIApp = Callable[[MutableMapping[str, Any], Callable[[], Awaitable[MutableMapping[str, Any]]], Callable[[MutableMapping[str, Any]], Awaitable[None]]], Awaitable[None]]

DEFAULT_MAX_BODY_MB = 12
DEFAULT_MAX_PDF_MB = 10

ALLOWED_METHODS = "GET, POST, DELETE, OPTIONS"
ALLOWED_HEADERS = "Authorization, Content-Type, X-API-Token"

# Hostnames that are always considered local. ``testclient`` is the default
# client host of Starlette's TestClient; a real ASGI server always reports a
# socket peer IP here, so it cannot be spoofed from the network.
LOCAL_HOSTNAMES = {"localhost", "127.0.0.1", "::1", "testclient"}
LOCAL_ORIGIN_HOSTNAMES = {"localhost", "127.0.0.1", "::1"}

_TRUTHY = {"1", "true", "yes", "on"}


def _env(name: str) -> str:
    return os.environ.get(name, "").strip()


def _env_int_mb(name: str, default_mb: int) -> int:
    raw = _env(name)
    if not raw:
        return default_mb * 1024 * 1024
    try:
        value = int(float(raw))
    except ValueError:
        return default_mb * 1024 * 1024
    return max(1, value) * 1024 * 1024


def get_api_token() -> Optional[str]:
    """Shared secret, or ``None`` when the API runs in local-only mode."""
    return _env("RESUMELENS_API_TOKEN") or None


def history_requires_token() -> bool:
    return _env("RESUMELENS_HISTORY_REQUIRE_TOKEN").lower() in _TRUTHY


def get_max_body_bytes() -> int:
    return _env_int_mb("RESUMELENS_MAX_BODY_MB", DEFAULT_MAX_BODY_MB)


def get_max_pdf_bytes() -> int:
    return _env_int_mb("RESUMELENS_MAX_PDF_MB", DEFAULT_MAX_PDF_MB)


def explicit_origins() -> List[str]:
    return [item.strip().rstrip("/") for item in _env("RESUMELENS_CORS_ORIGINS").split(",") if item.strip()]


def is_origin_allowed(origin: str) -> bool:
    if not origin:
        return False
    allowed = explicit_origins()
    if allowed:
        return origin.rstrip("/") in allowed
    try:
        parts = urlsplit(origin)
    except ValueError:
        return False
    if parts.scheme not in {"http", "https"}:
        return False
    return (parts.hostname or "").lower() in LOCAL_ORIGIN_HOSTNAMES


def is_local_client(host: Optional[str]) -> bool:
    if not host:
        return False
    if host in LOCAL_HOSTNAMES:
        return True
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        return False
    return ip.is_loopback or ip.is_private or ip.is_link_local


def extract_token(headers: Dict[str, str]) -> Optional[str]:
    authorization = headers.get("authorization", "")
    if authorization.lower().startswith("bearer "):
        return authorization[7:].strip() or None
    return headers.get("x-api-token") or None


def _decode_headers(scope: MutableMapping[str, Any]) -> Dict[str, str]:
    return {
        key.decode("latin-1").lower(): value.decode("latin-1")
        for key, value in scope.get("headers", [])
    }


async def _send_json(
    send: Callable[[MutableMapping[str, Any]], Awaitable[None]],
    status: int,
    payload: Dict[str, Any],
    extra_headers: Tuple[Tuple[bytes, bytes], ...] = (),
) -> None:
    body = json.dumps(payload).encode("utf-8")
    headers: List[Tuple[bytes, bytes]] = [
        (b"content-type", b"application/json"),
        (b"content-length", str(len(body)).encode("latin-1")),
        (b"cache-control", b"no-store"),
        *extra_headers,
    ]
    await send({"type": "http.response.start", "status": status, "headers": headers})
    await send({"type": "http.response.body", "body": body})


async def _send_preflight(
    send: Callable[[MutableMapping[str, Any]], Awaitable[None]], origin: str
) -> None:
    headers = [
        (b"access-control-allow-origin", origin.encode("latin-1")),
        (b"vary", b"Origin"),
        (b"access-control-allow-methods", ALLOWED_METHODS.encode("latin-1")),
        (b"access-control-allow-headers", ALLOWED_HEADERS.encode("latin-1")),
        (b"access-control-max-age", b"600"),
        (b"content-length", b"0"),
    ]
    await send({"type": "http.response.start", "status": 204, "headers": headers})
    await send({"type": "http.response.body", "body": b""})


async def _read_body(
    receive: Callable[[], Awaitable[MutableMapping[str, Any]]], max_bytes: int
) -> Tuple[bytes, bool]:
    """Buffer a chunked body, returning ``(body, within_limit)``."""
    body = b""
    while True:
        message = await receive()
        if message.get("type") != "http.request":
            return body, True
        body += message.get("body", b"")
        if len(body) > max_bytes:
            return b"", False
        if not message.get("more_body", False):
            return body, True


def _replay(body: bytes) -> Callable[[], Awaitable[MutableMapping[str, Any]]]:
    delivered = False

    async def receive() -> MutableMapping[str, Any]:
        nonlocal delivered
        if not delivered:
            delivered = True
            return {"type": "http.request", "body": body, "more_body": False}
        return {"type": "http.disconnect"}

    return receive


def _with_cors(
    send: Callable[[MutableMapping[str, Any]], Awaitable[None]], origin: str
) -> Callable[[MutableMapping[str, Any]], Awaitable[None]]:
    async def wrapped(message: MutableMapping[str, Any]) -> None:
        if message.get("type") == "http.response.start":
            headers = list(message.get("headers", []))
            headers.append((b"access-control-allow-origin", origin.encode("latin-1")))
            headers.append((b"vary", b"Origin"))
            message = {**message, "headers": headers}
        await send(message)

    return wrapped


class SecurityMiddleware:
    """Origin guard, optional token auth, local-only gate and body ceiling."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(
        self,
        scope: MutableMapping[str, Any],
        receive: Callable[[], Awaitable[MutableMapping[str, Any]]],
        send: Callable[[MutableMapping[str, Any]], Awaitable[None]],
    ) -> None:
        if scope.get("type") != "http":
            await self.app(scope, receive, send)
            return

        headers = _decode_headers(scope)
        method = str(scope.get("method", "GET")).upper()
        path = str(scope.get("path", ""))
        origin = headers.get("origin")

        # 1. Cross-site requests never reach the application.
        if origin and not is_origin_allowed(origin):
            await _send_json(
                send,
                403,
                {
                    "detail": (
                        "Origin not allowed. Set RESUMELENS_CORS_ORIGINS to allow it, "
                        "or call the API through the local web app."
                    )
                },
            )
            return

        if method == "OPTIONS" and headers.get("access-control-request-method"):
            if not origin:
                await _send_json(send, 403, {"detail": "CORS preflight requires an Origin header."})
                return
            await _send_preflight(send, origin)
            return

        # 2. Body ceiling.
        max_body = get_max_body_bytes()
        content_length = headers.get("content-length")
        next_receive = receive
        if content_length is not None:
            try:
                declared = int(content_length)
            except ValueError:
                await _send_json(send, 400, {"detail": "Invalid Content-Length header."})
                return
            if declared > max_body:
                await _send_json(
                    send,
                    413,
                    {"detail": f"Request body too large (limit {max_body // (1024 * 1024)} MiB)."},
                )
                return
        elif method in {"POST", "PUT", "PATCH"}:
            body, within_limit = await _read_body(receive, max_body)
            if not within_limit:
                await _send_json(
                    send,
                    413,
                    {"detail": f"Request body too large (limit {max_body // (1024 * 1024)} MiB)."},
                )
                return
            next_receive = _replay(body)

        # 3. Authentication / network gate (health checks stay open).
        if path != "/api/health":
            token = get_api_token()
            if token:
                provided = extract_token(headers)
                if not provided or not hmac.compare_digest(provided, token):
                    await _send_json(
                        send,
                        401,
                        {"detail": "Missing or invalid API token."},
                        extra_headers=((b"www-authenticate", b"Bearer"),),
                    )
                    return
            else:
                client = scope.get("client")
                host = client[0] if client else None
                if not is_local_client(host):
                    await _send_json(
                        send,
                        403,
                        {
                            "detail": (
                                "Remote access is disabled. Set RESUMELENS_API_TOKEN and send it as "
                                "'Authorization: Bearer <token>' to reach this API from another host."
                            )
                        },
                    )
                    return
                if history_requires_token() and path.startswith("/api/history"):
                    await _send_json(
                        send,
                        503,
                        {
                            "detail": (
                                "History is disabled: RESUMELENS_HISTORY_REQUIRE_TOKEN is set but "
                                "RESUMELENS_API_TOKEN is not configured."
                            )
                        },
                    )
                    return

        await self.app(scope, next_receive, _with_cors(send, origin) if origin else send)
