import json
import logging
import requests
from django.conf import settings

logger = logging.getLogger(__name__)

CLASSIFICATION_PROMPT = """You are a support ticket classifier. Given a support ticket description, you must classify it into:

1. category: one of ["billing", "technical", "account", "general"]
   - billing: payment issues, invoices, charges, refunds, subscriptions
   - technical: bugs, errors, crashes, performance issues, feature not working
   - account: login problems, password resets, profile settings, permissions
   - general: everything else, questions, feedback, requests

2. priority: one of ["low", "medium", "high", "critical"]
   - low: minor inconvenience, cosmetic issue, general question
   - medium: feature not working as expected, workaround exists
   - high: important feature broken, significant business impact
   - critical: complete outage, data loss, security breach, no workaround

Respond ONLY with a valid JSON object, no explanation, no markdown:
{"category": "<category>", "priority": "<priority>"}

Ticket description:
"""


def classify_ticket(description: str) -> dict:
    """
    Call the configured LLM API to classify a ticket description.
    Returns {"suggested_category": "...", "suggested_priority": "..."}
    Falls back to None values on any error.
    """
    api_key = settings.LLM_API_KEY
    if not api_key:
        logger.warning("LLM_API_KEY not set, skipping classification")
        return {"suggested_category": None, "suggested_priority": None}

    provider = settings.LLM_PROVIDER.lower()

    try:
        if provider == "anthropic":
            return _classify_anthropic(description, api_key)
        elif provider == "openai":
            return _classify_openai(description, api_key)
        else:
            logger.warning(f"Unknown LLM provider: {provider}")
            return {"suggested_category": None, "suggested_priority": None}
    except Exception as e:
        logger.error(f"LLM classification failed: {e}")
        return {"suggested_category": None, "suggested_priority": None}


def _parse_llm_response(text: str) -> dict:
    """Parse LLM JSON response and map to valid choices."""
    valid_categories = {"billing", "technical", "account", "general"}
    valid_priorities = {"low", "medium", "high", "critical"}

    # Strip markdown code blocks if present
    text = text.strip()
    if text.startswith("```"):
        text = text.split("```")[1]
        if text.startswith("json"):
            text = text[4:]

    data = json.loads(text.strip())
    category = data.get("category", "").lower()
    priority = data.get("priority", "").lower()

    return {
        "suggested_category": category if category in valid_categories else None,
        "suggested_priority": priority if priority in valid_priorities else None,
    }


def _classify_anthropic(description: str, api_key: str) -> dict:
    response = requests.post(
        "https://api.anthropic.com/v1/messages",
        headers={
            "x-api-key": api_key,
            "anthropic-version": "2023-06-01",
            "content-type": "application/json",
        },
        json={
            "model": "claude-haiku-4-5-20251001",
            "max_tokens": 100,
            "messages": [
                {"role": "user", "content": CLASSIFICATION_PROMPT + description}
            ],
        },
        timeout=10,
    )
    response.raise_for_status()
    text = response.json()["content"][0]["text"]
    return _parse_llm_response(text)


def _classify_openai(description: str, api_key: str) -> dict:
    response = requests.post(
        "https://api.openai.com/v1/chat/completions",
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        json={
            "model": "gpt-4o-mini",
            "max_tokens": 100,
            "messages": [
                {"role": "user", "content": CLASSIFICATION_PROMPT + description}
            ],
        },
        timeout=10,
    )
    response.raise_for_status()
    text = response.json()["choices"][0]["message"]["content"]
    return _parse_llm_response(text)
