# Support Ticket System

A full-stack support ticket system with AI-powered ticket classification.

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Django 4.2 + Django REST Framework |
| Database | PostgreSQL 15 |
| Frontend | React 18 |
| AI | Anthropic Claude (claude-haiku) |
| Infrastructure | Docker + Docker Compose |

---

## Quick Start

### 1. Clone & configure

```bash
# Copy the env example
cp .env.example .env

# Add your LLM API key to .env
LLM_API_KEY=your_key_here
```

### 2. Run everything

```bash
docker-compose up --build
```

- Frontend: http://localhost:3000
- Backend API: http://localhost:8000/api/
- Django Admin: http://localhost:8000/admin/

That's it — migrations run automatically on startup.

---

## Environment Variables

| Variable | Description | Default |
|---|---|---|
| `LLM_API_KEY` | Your LLM API key | *(empty — LLM disabled)* |
| `LLM_PROVIDER` | `anthropic` or `openai` | `anthropic` |
| `SECRET_KEY` | Django secret key | dev default |
| `DEBUG` | Django debug mode | `True` |

---

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| `GET` | `/api/tickets/` | List all tickets (supports `?category=`, `?priority=`, `?status=`, `?search=`) |
| `POST` | `/api/tickets/` | Create a new ticket |
| `PATCH` | `/api/tickets/<id>/` | Update a ticket |
| `GET` | `/api/tickets/stats/` | Aggregated statistics |
| `POST` | `/api/tickets/classify/` | AI classification of a description |

---

## LLM Choice: Anthropic Claude (Haiku)

I chose **Anthropic Claude Haiku** for the following reasons:

1. **Speed**: Haiku is among the fastest models available, ideal for a "classify as you type" UX where latency matters. The user sees suggestions within ~1 second of finishing their description.

2. **Cost**: Haiku is very inexpensive — classification calls are tiny (< 200 tokens), so thousands of tickets can be classified for cents.

3. **Instruction following**: Claude is reliable at returning clean, structured JSON without markdown fences or extra commentary, which makes response parsing robust.

4. **Graceful degradation**: If the API key is missing or the call fails, the system falls back silently — the user can still submit tickets manually. This is handled in `backend/tickets/llm_service.py`.

OpenAI (`gpt-4o-mini`) is also supported — set `LLM_PROVIDER=openai` in your environment.

---

## Design Decisions

### Backend

- **Function-based views** over class-based for simplicity and readability at this scale.
- **DB-level aggregation** in the stats endpoint using Django ORM `Count`, `annotate`, and `Avg` — no Python-level loops.
- **Validation enforced** at both the serializer and model level (choices are defined on the model, validated in the serializer).
- The classify endpoint is **stateless** — it takes a description and returns suggestions, keeping concerns separated from ticket creation.

### Frontend

- **Debounced classification**: The AI classify call fires 800ms after the user stops typing in the description field (minimum 30 chars). This avoids hammering the API.
- **Optimistic UI**: New tickets and status updates appear immediately without a full re-fetch.
- **Tab navigation**: Submit + List in one tab, Dashboard in another — keeps the UI clean.
- **Dark industrial theme**: Space Mono for monospace elements, DM Sans for body — distinctive without being distracting.

### Docker

- Backend waits for PostgreSQL via a `pg_isready` health check before starting gunicorn.
- Migrations run automatically in the entrypoint — zero manual setup.
- `LLM_API_KEY` is passed via environment variable and never hardcoded.

---

## Project Structure

```
support-ticket-system/
├── backend/
│   ├── config/          # Django project settings, urls, wsgi
│   ├── tickets/         # App: models, views, serializers, llm_service
│   ├── Dockerfile
│   ├── entrypoint.sh
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── App.js       # All React components
│   │   ├── App.css      # All styles
│   │   └── api.js       # API service layer
│   ├── public/
│   └── Dockerfile
├── docker-compose.yml
└── README.md
```
