import os
import httpx
from typing import List, Dict, Any, Optional

class ListmonkClient:
    def __init__(self):
        # Read configurations from environment variables
        self.base_url = os.getenv("LISTMONK_URL", "http://localhost:9000/api").rstrip('/')
        self.username = os.getenv("LISTMONK_USERNAME", "")
        self.password = os.getenv("LISTMONK_PASSWORD", "")
        # Auth mode: 'basic' or 'token' (default to 'basic')
        self.auth_mode = os.getenv("LISTMONK_AUTH_MODE", "basic").lower()
        
    def _get_client(self) -> httpx.AsyncClient:
        headers = {"Content-Type": "application/json"}
        auth = None
        
        if self.username and self.password:
            if self.auth_mode == "token":
                # Custom Authorization header: token username:password
                headers["Authorization"] = f"token {self.username}:{self.password}"
            else:
                # Standard HTTP Basic Authentication (Authorization: Basic base64)
                auth = (self.username, self.password)
                
        return httpx.AsyncClient(
            auth=auth,
            headers=headers,
            timeout=15.0
        )

    async def test_connection(self) -> bool:
        """Tests connection to the Listmonk API."""
        try:
            async with self._get_client() as client:
                res = await client.get(f"{self.base_url}/health")
                return res.status_code == 200
        except Exception as e:
            print(f"Listmonk connection error: {e}")
            return False

    async def get_lists(self) -> List[Dict[str, Any]]:
        """Retrieves all subscriber lists."""
        async with self._get_client() as client:
            res = await client.get(f"{self.base_url}/lists?per_page=all")
            res.raise_for_status()
            data = res.json().get("data", {})
            if isinstance(data, dict) and "results" in data:
                return data["results"]
            return data if isinstance(data, list) else []

    async def get_templates(self) -> List[Dict[str, Any]]:
        """Retrieves all campaign templates."""
        async with self._get_client() as client:
            res = await client.get(f"{self.base_url}/templates")
            res.raise_for_status()
            data = res.json().get("data", [])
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

        async with self._get_client() as client:
            res = await client.post(f"{self.base_url}/campaigns", json=payload)
            res.raise_for_status()
            return res.json().get("data", {})

    async def get_template(self, template_id: int) -> Dict[str, Any]:
        """Retrieves a single template by ID."""
        async with self._get_client() as client:
            res = await client.get(f"{self.base_url}/templates/{template_id}")
            res.raise_for_status()
            return res.json().get("data", {})

    async def get_campaign(self, campaign_id: int) -> Dict[str, Any]:
        """Retrieves a single campaign's details."""
        async with self._get_client() as client:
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

        async with self._get_client() as client:
            res = await client.put(f"{self.base_url}/campaigns/{campaign_id}", json=payload)
            res.raise_for_status()
            return res.json().get("data", {})

    async def send_test(self, campaign_id: int, emails: List[str]) -> bool:
        """Sends a test campaign message to specified emails, merging campaign data to satisfy schema validation."""
        async with self._get_client() as client:
            # 1. Fetch current campaign details to satisfy schema validation on listmonk backend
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
            
            res = await client.post(f"{self.base_url}/campaigns/{campaign_id}/test", json=payload)
            if res.status_code == 200:
                return res.json().get("data", False)
            
            # Extract detailed validation/API error message from Listmonk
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
        async with self._get_client() as client:
            res = await client.put(f"{self.base_url}/campaigns/{campaign_id}/status", json=payload)
            if res.status_code == 200:
                return True
            res.raise_for_status()
            return False
