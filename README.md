# Smart Ticket Triage System

An API-first support ticket ingestion, classification, and confidence-based routing engine built with **Node.js + Express** and **PostgreSQL**. The system leverages **Google Gemini API** (with a rules-based keyword fallback) to classify incoming customer support tickets into predefined categories and route them to target queues. 

A core highlight is the **Evaluation Harness**, allowing system developers to analyze classification performance (Precision, Recall, F1 metrics) and iterate on prompt structures or confidence thresholds.

---

## Feature branch startup

Set DB_PASSWORD and JWT_SECRET in a private .env file using separate random values from `openssl rand -hex 32`. Run `docker compose up --build` for a new isolated PostgreSQL database and the API. Redis and Ollama are optional infrastructure profiles only. Workers and model serving are pending.

For native setup apply both migrations in numeric order. POST JSON with email and password (10+ characters, maximum 72 bytes) to /api/auth/register and then /api/auth/login. All ticket and reporting examples require an Authorization header with Bearer followed by the accessToken. POST refreshToken to /api/auth/refresh to rotate both tokens. POST /api/auth/logout with the bearer header to revoke. Registration creates customers only. A database operator assigns agent and admin roles. Staff can access bulk imports, reports and GET /api/queue. PATCH /api/tickets/:id takes version, agentId, status and urgency. Agents may only claim unassigned tickets or update their own.

## Backend reliability and offline evaluation

Run `npm ci`, `npm test` and `npm run baseline` with Node 22+. The tests use in-memory PostgreSQL (PGlite) and disable Gemini. The CI workflow also targets a disposable PostgreSQL 16 instance and exercises HTTP requests. Only run the HTTP smoke script on an empty, disposable database.

| Offline method | Correct / 1,024 | Accuracy | Macro F1 |
| --- | ---: | ---: | ---: |
| Keyword rules | 518 | 50.59% | 47.51% |
| TF-IDF nearest centroid | 877 | 85.64% | 85.63% |

The fixture includes generated examples. Record test_1008 lacks a description and is excluded from both offline methods. Five folds are assigned by hashing normalized titles, keeping identical titles together. Each fold uses vocabulary and centroids learned only from the other four. Similar templates may still overlap. This experiment measures category predictions only. The centroid model is offline and the live API uses Gemini or rules. No production accuracy or latency is implied.

### Bulk imports and reports

For an existing tickets database, apply `psql -d ticket_triage -v ON_ERROR_STOP=1 -f db/migrations/001_imports.sql -f db/migrations/002_workflow.sql`. For a new empty database, first initialize with `db/schema.sql`. **The original schema script drops the tickets table. Never run it against stored data.**

```sh
curl -i http://127.0.0.1:3000/api/tickets/bulk \
  -H 'Content-Type: application/json' -H 'Idempotency-Key: demo-001' \
  -d '{"tickets":[{"title":"Refund","description":"Please refund my last invoice."}]}'
curl http://127.0.0.1:3000/api/reports/triage
```

Use 1–25 tickets per request within the 100 KB JSON limit. The key and all rows commit in a single SQL statement. The first request returns 201. Replaying the same ordered, trimmed titles and descriptions returns 200. Different content under the same key returns 409. Concurrent callers can duplicate model calls but only one batch persists. Keys are global and retained indefinitely. Classification runs in groups of four per request. Gemini errors force manual review. Without a configured API key, the rules demo can auto-route and should only be used with test data.

The server defaults to loopback. Before public deployment add authentication, tenant-scoped access, rate limits, provider timeouts and retention controls. Use a separate database for evaluation writes because reports include all tickets.

## Architecture Overview

```mermaid
graph TD
    Client[Client / Ingestion API] -->|POST /api/tickets| App[Express Backend]
    App -->|Ticket Title & Desc| Classifier[LLM Classifier / Fallback Regex]
    Classifier -->|Category + Confidence| Router[Confidence-Based Router]
    
    subgraph Routing Logic
        Router -->|Confidence >= Threshold| Auto["Auto-Routed Queue (Category)"]
        Router -->|Confidence < Threshold| Manual["Manual Review Queue"]
    end
    
    Auto -->|Persist Ticket & Decision| DB[(PostgreSQL)]
    Manual -->|Persist Ticket & Decision| DB
    
    Harness[Evaluation Harness CLI] -->|Loads test-tickets.json| Classifier
    Harness -->|Computes Precision, Recall, F1| Results[Console Report & DB Log]
```

---

## Features

1. **Structured LLM Classification**: Uses the official `@google/generative-ai` SDK with JSON schemas to classify tickets into:
   * `Technical Support`
   * `Billing & Payments`
   * `Account Access & Security`
   * `Feature Request`
   * `General Inquiry`
2. **Confidence-Based Routing**: Tickets with confidence ratings $\ge$ threshold are auto-routed directly. Lower confidence items trigger flags for manual human triage.
3. **Resilient Local Fallback Engine**: If no API credentials are provided or if rate limits occur, the server falls back to regular-expression keyword extraction.
4. **Interactive Evaluation Harness CLI**: Runs evaluations against a gold-standard labeled test dataset of 25 tickets to measure system accuracy. Supports threshold and prompt-overrides in real-time.

---

## Getting Started

### 1. Prerequisites
* **Node.js** (v18+)
* **PostgreSQL** (v14+)

### 2. Database Initialization
Ensure PostgreSQL is active. Create the target database and execute the schema:
```bash
# Create database
createdb ticket_triage

# Load Schema
psql -d ticket_triage -v ON_ERROR_STOP=1 -f db/schema.sql -f db/migrations/001_imports.sql -f db/migrations/002_workflow.sql
```

### 3. Environment Setup
Copy the configuration template and edit `.env`:
```bash
cp .env.example .env
```
Fill in database credentials and your `GEMINI_API_KEY`:
```env
PORT=3000
DB_HOST=127.0.0.1
DB_PORT=5432
DB_USER=your_username
DB_PASSWORD=
DB_NAME=ticket_triage
GEMINI_API_KEY=AIzaSy...
CLASSIFIER_MODEL=gemini-1.5-flash
CONFIDENCE_THRESHOLD=0.7
```

### 4. Installation
```bash
npm install
```

---

## Running the Server

Start the API server locally:
```bash
npm start
```

### REST API Documentation

#### Ingest Ticket
* **Endpoint**: `POST /api/tickets`
* **Content-Type**: `application/json`
* **Request Body**:
  ```json
  {
    "title": "Cannot log in to dashboard",
    "description": "I forgot my password and when I click on reset password, it doesn't send the recovery email."
  }
  ```
* **Response (201 Created)**:
  ```json
  {
    "message": "Ticket triaged and recorded successfully.",
    "ticket": {
      "id": 1,
      "title": "Cannot log in to dashboard",
      "description": "I forgot my password...",
      "created_at": "2026-07-12T11:45:00.000Z"
    },
    "classification": {
      "category": "Account Access & Security",
      "confidence": 0.95,
      "reasoning": "Detected request regarding password recovery issues.",
      "provider": "gemini-api"
    },
    "routing": {
      "decision": "auto_routed",
      "routed_to": "Account Access & Security"
    }
  }
  ```

#### Fetch Triaged Tickets
* **Endpoint**: `GET /api/tickets`
* **Query Parameters**:
  * `category` (Filter by classification category)
  * `routing_decision` (`auto_routed` or `manual_review`)
  * `min_confidence` (Float threshold limit, e.g., `0.8`)
  * `limit` (Row size constraint, default `50`)
* **Response (200 OK)**:
  ```json
  {
    "count": 1,
    "tickets": [
      {
        "id": 1,
        "title": "Cannot log in to dashboard",
        "category": "Account Access & Security",
        "confidence": 0.95,
        "routing_decision": "auto_routed",
        "routed_to": "Account Access & Security",
        "created_at": "2026-07-12T11:45:00.000Z"
      }
    ]
  }
  ```

---

## Evaluation Harness Guide
---

## Historical Gemini results on the previous 275-ticket fixture

[#evaluation-results](#evaluation-results)

Previously recorded run against a labeled gold-standard set of 275 support tickets spanning 5 categories, using `gemini-3.6-flash`:

| Metric | Value |
|---|---|
| Overall Accuracy | 86.2% (237/275) |
| Average Confidence | 0.948 |
| Auto-Routing Rate | 100.0% |
| Manual Review Rate | 0.0% |

### Per-Category Performance

| Category | Precision | Recall | F1 Score |
|---|---|---|---|
| Technical Support | 0.864 | 0.927 | 0.895 |
| Billing & Payments | 0.771 | 0.982 | 0.864 |
| Account Access & Security | 0.845 | 0.891 | 0.867 |
| Feature Request | 0.917 | 1.000 | 0.957 |
| General Inquiry | 1.000 | 0.509 | 0.675 |

**Note:** General Inquiry shows perfect precision but lower recall — the classifier tends to route ambiguous tickets into more specific-sounding categories (e.g., Billing, Feature Request) rather than the catch-all bucket. Future work includes refining the prompt to better distinguish general/ambiguous tickets from specific-category tickets.

The current dataset is larger. Running the command below starts a new evaluation and may incur Gemini charges.
The evaluation tool benchmarks classifications against `data/test-tickets.json`. Use it to optimize system configurations.

### Run Standard Metrics Pipeline
```bash
npm run evaluate
```

### Advanced CLI Arguments
* **Change Confidence Threshold**: Test how setting a higher threshold affects auto-routed queue accuracies vs review rates:
  ```bash
  node scripts/evaluate.js --threshold 0.85
  ```
* **Iterate Prompt Designs**: Specify a target prompt template file to test custom instruction revisions:
  ```bash
  node scripts/evaluate.js --prompt prompts/experimental_prompt.txt
  ```
  *(Make sure experimental prompt contains the `{{TICKET_CONTENT}}` placeholder)*
* **Persist Evaluation Test Rows to PostgreSQL**:
  ```bash
  npm run evaluate:save
  ```
