# VerifyChain

A zero-knowledge document notarization and verification platform built with **FastAPI**, **React + TypeScript**, **Tailwind CSS**, and a persistent **Proof-of-Work blockchain ledger** backed by **PostgreSQL**.

> **Live Demo:** [verifychain-platform.vercel.app](url)  
> **API Docs (Swagger):** [https://verifychain-platform.onrender.com/](url)/docs

## Why I Built This

Most "document verification" demos ask you to upload sensitive files (contracts, offer letters, degree certificates) to a random server, or they keep a toy blockchain in memory that wipes itself every time the server restarts.

I built **VerifyChain** to fix both of those problems:

- **Zero-knowledge privacy:** Your file is hashed locally in your browser using the native **Web Crypto API (`SHA-256`)**. The actual file never leaves your device — only its 64-character cryptographic fingerprint and basic metadata are anchored on-chain.
- **Persistent, tamper-evident ledger:** Every notarization (and revocation) mines a Proof-of-Work block stored in **PostgreSQL**, so serverless cold starts or redeploys never lose chain history.
- **No-login public verification:** Anyone with a file or a SHA-256 hash can verify authenticity, timestamp, and revocation status on the public `/verify` portal without creating an account.

## Key Features

- **Browser-Side SHA-256 Notarization** — Hash files of any size locally without hitting server upload limits or exposing confidential contents.
- **Public Verification Portal (`/verify`)** — Drop a file or paste a 64-character SHA-256 hash (also supports shareable `/verify?hash=<sha256>` deep links).
- **Immutable Document Revocation** — Because blockchain blocks cannot be edited or deleted, revoking a document mines a new `revocation` block referencing the original block index and reason.
- **Downloadable Verification Certificates** — One-click standalone HTML/printable proof certificate containing the document hash, block index, block hash, timestamp, and public verify link.
- **My Documents Dashboard** — Searchable view of all documents you've notarized, with status badges (`Verified` / `Revoked`), one-click hash copy, verify links, and revocation controls.
- **Blockchain Explorer + Interactive Tamper Simulator** — Inspect every block's payload, nonce, and hashes, run a full chain integrity check, or toggle **Tamper Simulator** to edit any block's data locally and watch SHA-256 hashes cascade red across downstream blocks in real time.
- **Dark & Light Mode** — Responsive Tailwind CSS interface with persistent theme switching.

## Architecture & How It Works

```text
Browser (React + TypeScript + Web Crypto API)
  │
  │  1. Computes SHA-256 locally (file never leaves device)
  │  2. Sends { filename, file_hash, file_size, notes } via HTTPS + JWT
  ▼
FastAPI Backend (Render)
  │  • Non-blocking PoW mining via run_in_threadpool + threading.RLock
  │  • Validates Genesis block (#0), PoW target prefix, and previous_hash links
  │  • Appends document & revocation blocks atomically
  ▼
PostgreSQL Database (Neon)
  ├── users            (bcrypt-hashed credentials)
  ├── documents        (file_hash, metadata, block_index, revocation state)
  └── blockchain_state (serialized chain persisted after every block)
```

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | React 18, TypeScript, Vite 5, Tailwind CSS 3, React Router v6, Axios, Lucide Icons, React Dropzone, Web Crypto API |
| **Backend** | Python 3.11, FastAPI, SQLAlchemy 2.0, Pydantic v2 (`pydantic-settings`), Uvicorn |
| **Auth & Security** | JWT (`python-jose`), bcrypt (`passlib[bcrypt]`, `bcrypt==4.0.1`), env-based CORS, upload size guardrails |
| **Database** | PostgreSQL (Neon in production), SQLite (zero-config local dev) |
| **Testing & Tooling** | `pytest`, FastAPI `TestClient`, ESLint 9, TypeScript strict mode |
| **Deployment** | Vercel (Frontend), Render (Backend API), Neon (Managed PostgreSQL) |

## API Overview

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/auth/register` | Public | Create a new user account |
| `POST` | `/auth/login` | Public | Authenticate and receive a JWT bearer token |
| `GET` | `/auth/me` | Bearer | Get current authenticated user profile |
| `POST` | `/documents/notarize` | Bearer | Anchor a client-computed SHA-256 fingerprint on-chain |
| `POST` | `/documents/upload` | Bearer | Server-side hash & anchor (capped by `MAX_UPLOAD_SIZE_MB`) |
| `GET` | `/documents/my-documents` | Bearer | List current user's notarized documents |
| `POST` | `/documents/{id}/revoke
