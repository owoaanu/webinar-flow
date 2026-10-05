import os
import time
import socket
import httpx
from typing import List, Dict, Any, Optional

# Prioritize IPv4 socket resolution to prevent Linux IPv6 handshake deadlocks
_orig_getaddrinfo = socket.getaddrinfo
def _ipv4_first_getaddrinfo(host, port, family=0, type=0, proto=0, flags=0):
    try:
        if family == 0 or family == socket.AF_UNSPEC:
            res = _orig_getaddrinfo(host, port, socket.AF_INET, type, proto, flags)
            if res:
                return res
    except Exception:
        pass
    return _orig_getaddrinfo(host, port, family, type, proto, flags)

socket.getaddrinfo = _ipv4_first_getaddrinfo

class ListmonkClient:
    def __init__(self):
        # Read configurations from environment variables
        self.base_url = os.getenv("LISTMONK_URL", "http://localhost:9000/api").rstrip('/')
        self.username = os.getenv("LISTMONK_USERNAME", "")
        self.password = os.getenv("LISTMONK_PASSWORD", "")
        self.auth_mode = os.getenv("LISTMONK_AUTH_MODE", "basic").lower()

        # Shared persistent AsyncClient for connection reuse & HTTP keep-alive
        self._client: Optional[httpx.AsyncClient] = None

        # In-memory TTL caches
        self._templates_cache: Optional[List[Dict[str, Any]]] = None
        self._templates_cache_time: float = 0.0
        self._templates_ttl: float = 300.0  # 5 minutes

        self._lists_cache: Optional[List[Dict[str, Any]]] = None
        self._lists_cache_time: float = 0.0
        self._lists_ttl: float = 300.0  # 5 minutes

        self._health_cache: Optional[bool] = None
        self._health_cache_time: float = 0.0
        self._health_ttl: float = 60.0  # 60 seconds

    def _get_client(self) -> httpx.AsyncClient:
        if self._client is None or self._client.is_closed:
            headers = {"Content-Type": "application/json"}
            auth = None

            if self.username and self.password:
                if self.auth_mode == "token":
                    headers["Authorization"] = f"token {self.username}:{self.password}"
                else:
                    auth = (self.username, self.password)

            limits = httpx.Limits(max_keepalive_connections=10, max_connections=20, keepalive_expiry=60.0)
            timeout = httpx.Timeout(15.0, connect=5.0)

            self._client = httpx.AsyncClient(
                auth=auth,
                headers=headers,
                timeout=timeout,
                limits=limits,
                http2=False
            )
        return self._client

    def invalidate_cache(self):
        """Clears all in-memory caches."""
        self._templates_cache = None
        self._lists_cache = None
        self._health_cache = None

    async def close(self):
        """Gracefully closes persistent client connection."""
        if self._client and not self._client.is_closed:
            await self._client.aclose()

    async def test_connection(self, force_refresh: bool = False) -> bool:
        """Tests connection to the Listmonk API, cached for 60 seconds."""
        now = time.time()
        if not force_refresh and self._health_cache is not None and (now - self._health_cache_time) < self._health_ttl:
            return self._health_cache

        try:
            client = self._get_client()
            res = await client.get(f"{self.base_url}/health")
            ok = res.status_code == 200
            self._health_cache = ok
            self._health_cache_time = now
            return ok
        except Exception as e:
            print(f"Listmonk connection error: {e}")
            self._health_cache = False
            self._health_cache_time = now
            return False

    async def get_lists(self, force_refresh: bool = False) -> List[Dict[str, Any]]:
        """Retrieves all subscriber lists with 5-minute in-memory caching."""
        now = time.time()
        if not force_refresh and self._lists_cache is not None and (now - self._lists_cache_time) < self._lists_ttl:
            return self._lists_cache

        client = self._get_client()
        res = await client.get(f"{self.base_url}/lists?per_page=all")
        res.raise_for_status()
        data = res.json().get("data", {})
        results: List[Dict[str, Any]] = []
        if isinstance(data, dict) and "results" in data:
            results = data["results"]
        elif isinstance(data, list):
            results = data
        
        self._lists_cache = results
        self._lists_cache_time = now
        return results

    async def get_templates(self, force_refresh: bool = False) -> List[Dict[str, Any]]:
        """Retrieves all campaign templates with 5-minute in-memory caching."""
        now = time.time()
        if not force_refresh and self._templates_cache is not None and (now - self._templates_cache_time) < self._templates_ttl:
            return self._templates_cache

        client = self._get_client()
        res = await client.get(f"{self.base_url}/templates")
        res.raise_for_status()
        data = res.json().get("data", [])
        self._templates_cache = data
        self._templates_cache_time = now
        return data

    async def create_campaign(
        self,
        name: str,
        subject: str,
        list_ids: List[int],
        body_content: str,
        template_id: Optional[int] = None,
        tags: Optional[List[str]] = None,
        content_type: str = "html"
    ) -> Dict[str, Any]:
        """Creates a campaign in Listmonk."""
        payload = {
            "name": name,
            "subject": subject,
            "lists": list_ids,
            "type": "regular",
            "content_type": content_type,
            "body": body_content,
            "tags": tags or []
        }
        if template_id:
            payload["template_id"] = template_id

        client = self._get_client()
        res = await client.post(f"{self.base_url}/campaigns", json=payload)
        res.raise_for_status()
        return res.json().get("data", {})

    async def get_template(self, template_id: int) -> Dict[str, Any]:
        """Retrieves a single template by ID."""
        client = self._get_client()
        res = await client.get(f"{self.base_url}/templates/{template_id}")
        res.raise_for_status()
        return res.json().get("data", {})

    async def get_campaign(self, campaign_id: int) -> Dict[str, Any]:
        """Retrieves a single campaign's details."""
        client = self._get_client()
        res = await client.get(f"{self.base_url}/campaigns/{campaign_id}")
        res.raise_for_status()
        return res.json().get("data", {})

    async def update_campaign(
        self,
        campaign_id: int,
        name: str,
        subject: str,
        list_ids: List[int],
        body_content: str,
        template_id: Optional[int] = None,
        tags: Optional[List[str]] = None,
        content_type: str = "html"
    ) -> Dict[str, Any]:
        """Updates an existing campaign in Listmonk."""
        payload = {
            "name": name,
            "subject": subject,
            "lists": list_ids,
            "type": "regular",
            "content_type": content_type,
            "body": body_content,
            "tags": tags or []
        }
        if template_id:
            payload["template_id"] = template_id

        client = self._get_client()
        res = await client.put(f"{self.base_url}/campaigns/{campaign_id}", json=payload)
        res.raise_for_status()
        return res.json().get("data", {})

    async def send_test(self, campaign_id: int, emails: List[str]) -> bool:
        """Sends a test campaign message to specified emails, merging campaign data to satisfy schema validation."""
        campaign_data = await self.get_campaign(campaign_id)

        payload = {
            "name": campaign_data.get("name"),
            "subject": campaign_data.get("subject"),
            "lists": [lst.get("id") if isinstance(lst, dict) else lst for lst in campaign_data.get("lists", [])],
            "type": campaign_data.get("type", "regular"),
            "content_type": campaign_data.get("content_type", "html"),
            "body": campaign_data.get("body", ""),
            "subscribers": emails
        }

        # Avoid sending None/null values which fail Go structure deserialization
        for field in ["template_id", "from_email", "messenger", "tags"]:
            val = campaign_data.get(field)
            if val is not None:
                payload[field] = val

        client = self._get_client()
        res = await client.post(f"{self.base_url}/campaigns/{campaign_id}/test", json=payload)
        if res.status_code == 200:
            return res.json().get("data", False)

        try:
            err_detail = res.json().get("message", res.text)
        except Exception:
            err_detail = res.text
        raise Exception(f"Listmonk API error: {err_detail}")

    async def send_campaign(self, campaign_id: int) -> bool:
        """Triggers the final sending/scheduling of a campaign."""
        payload = {
            "status": "running"
        }
        client = self._get_client()
        res = await client.put(f"{self.base_url}/campaigns/{campaign_id}/status", json=payload)
        if res.status_code == 200:
            return True
        res.raise_for_status()
        return False
