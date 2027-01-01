"""Base HTTP client for Threat Intelligence providers with timeouts, retries, and circuit breaker."""

from __future__ import annotations

import logging
import threading
import time
from typing import Any

import httpx

logger = logging.getLogger("cyber_black_sentinel.logx_threat_intel")


class ProviderRequestError(Exception):
    """Sanitized provider failure with HTTP status and retryability metadata."""

    def __init__(self, message: str, status_code: int | None = None, retryable: bool = False) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.retryable = retryable


class BaseThreatIntelProvider:
    """Shared resilient HTTPS client for external Threat Intelligence APIs.

    Note: Sentinel does not have LogX's distributed `ti_provider_state` table, so
    cooldown/circuit-breaker state uses the safe process-local fallback.
    """

    provider_name: str = "provider"

    def __init__(
        self,
        api_key: str | None = None,
        timeout_seconds: float = 10.0,
        max_retries: int = 2,
        backoff_base: float = 0.6,
        http_client: Any = None,
    ) -> None:
        self.api_key = (api_key or "").strip()
        self.timeout_seconds = float(timeout_seconds)
        self.max_retries = max(0, int(max_retries))
        self.backoff_base = float(backoff_base)
        self._http_client = http_client
        self._shared_client: httpx.Client | None = None
        self._lock = threading.Lock()
        self._cooldown_until: float = 0.0
        self._consecutive_failures: int = 0

    def _get_shared_client(self) -> httpx.Client:
        if self._shared_client is None:
            with self._lock:
                if self._shared_client is None:
                    timeout = httpx.Timeout(
                        connect=min(3.0, self.timeout_seconds),
                        read=self.timeout_seconds,
                        write=min(5.0, self.timeout_seconds),
                        pool=min(3.0, self.timeout_seconds),
                    )
                    self._shared_client = httpx.Client(timeout=timeout)
        return self._shared_client

    @property
    def is_configured(self) -> bool:
        return bool(self.api_key)

    def _in_cooldown(self) -> bool:
        with self._lock:
            return time.monotonic() < self._cooldown_until

    def _record_success(self) -> None:
        with self._lock:
            self._consecutive_failures = 0
            self._cooldown_until = 0.0

    def _record_failure(self, cooldown_seconds: float | None = None) -> None:
        with self._lock:
            self._consecutive_failures += 1
            if cooldown_seconds and cooldown_seconds > 0:
                self._cooldown_until = max(self._cooldown_until, time.monotonic() + float(cooldown_seconds))
            elif self._consecutive_failures >= 3:
                self._cooldown_until = time.monotonic() + 30.0

    def _get_json(
        self,
        url: str,
        headers: dict[str, str],
        params: dict[str, Any] | None = None,
    ) -> tuple[int, dict[str, Any]]:
        if not self.is_configured:
            raise ProviderRequestError(
                f"{self.provider_name} API key is not configured.",
                status_code=None,
                retryable=False,
            )

        if self._in_cooldown():
            logger.warning("ti_provider_cooldown provider=%s", self.provider_name)
            raise ProviderRequestError(
                f"{self.provider_name} is temporarily cooling down after rate limit or repeated errors.",
                status_code=429,
                retryable=False,
            )

        last_exc: ProviderRequestError | None = None

        for attempt in range(self.max_retries + 1):
            try:
                if self._http_client is not None:
                    resp = self._http_client.get(
                        url,
                        headers=headers,
                        params=params,
                        timeout=self.timeout_seconds,
                    )
                else:
                    resp = self._get_shared_client().get(
                        url,
                        headers=headers,
                        params=params,
                    )

                status = int(resp.status_code)
                if status == 200:
                    self._record_success()
                    try:
                        payload = resp.json()
                    except ValueError as exc:
                        raise ProviderRequestError(
                            f"{self.provider_name} returned an invalid JSON response.",
                            status_code=status,
                            retryable=False,
                        ) from exc
                    return status, payload

                if status in (401, 403):
                    self._record_failure(cooldown_seconds=60.0)
                    raise ProviderRequestError(
                        f"{self.provider_name} authentication failed (HTTP {status}).",
                        status_code=status,
                        retryable=False,
                    )

                if status == 404:
                    self._record_success()
                    return status, {}

                if status == 429:
                    retry_after_raw = resp.headers.get("Retry-After") if hasattr(resp, "headers") else None
                    try:
                        retry_after = min(float(retry_after_raw), 60.0) if retry_after_raw else 30.0
                    except (TypeError, ValueError):
                        retry_after = 30.0
                    if retry_after <= 2.0 and attempt < self.max_retries:
                        time.sleep(max(0.1, retry_after))
                        continue
                    self._record_failure(cooldown_seconds=retry_after)
                    raise ProviderRequestError(
                        f"{self.provider_name} rate limit reached (HTTP 429).",
                        status_code=429,
                        retryable=False,
                    )

                if status >= 500:
                    last_exc = ProviderRequestError(
                        f"{self.provider_name} server error (HTTP {status}).",
                        status_code=status,
                        retryable=True,
                    )
                else:
                    raise ProviderRequestError(
                        f"{self.provider_name} returned HTTP {status}.",
                        status_code=status,
                        retryable=False,
                    )
            except httpx.TimeoutException:
                last_exc = ProviderRequestError(
                    f"{self.provider_name} request timed out.",
                    status_code=None,
                    retryable=True,
                )
            except ProviderRequestError as exc:
                if not exc.retryable:
                    raise
                last_exc = exc
            except Exception:
                last_exc = ProviderRequestError(
                    f"{self.provider_name} request failed due to a network or transport error.",
                    status_code=None,
                    retryable=True,
                )

            if attempt < self.max_retries:
                time.sleep(self.backoff_base * (2 ** attempt))

        self._record_failure()
        assert last_exc is not None
        raise last_exc
