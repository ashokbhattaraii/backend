# Chatty Backend - AI-Powered RAG System

A NestJS-based backend application that provides Retrieval-Augmented Generation (RAG) capabilities using Qdrant vector database, Ollama/ OpenAI LLM, and OpenAI SDK.

## Features

- **RAG Pipeline**: Semantic search and AI-powered question answering
- **Document Management**: Upload and process documents with vector embeddings
- **Multi-Collection Search**: Workspace-specific and sector-based knowledge bases
- **Embedding Generation**: Automatic document chunking and vector embedding creation
- **Organization Management**: Multi-organization support with role-based access control
- **Member Invitations**: Invite workspace members and admins with customizable permissions
- **API Key Authentication**: Secure access for widget integrations
- **Widget Support**: Slack integration (with future support for Messenger, WhatsApp, etc.)
- **Query History**: Track and analyze user interactions
- **Workspace Management**: Multi-tenant support with organization-specific settings
- **Customizable Models**: Support for org-specific LLM and embedding models
- **Flexible Embedding Models**: Support for multiple embedding providers (Ollama, OpenAI)

## Tech Stack

- **Framework**: NestJS (Fastify)
- **Database**: PostgreSQL (Prisma ORM)
- **Vector DB**: Qdrant
- **LLM**: Ollama (llama3.1, nomic-embed-text) + OpenAI
- **Language**: TypeScript
- **API Documentation**: Swagger/OpenAPI
- **Code Quality**: ESLint, Prettier, Husky

## Prerequisites

- Node.js >= 24.11.0
- pnpm >= 8.14.0
- Docker & Docker Compose (for containerized setup)
- PostgreSQL database
- Qdrant instance
- Ollama instance

## Installation

### 1. Clone the Repository

```bash
git clone <repository-url> chatty-be
```
cd chatty-be
```

### 2. Install Dependencies

```bash
pnpm install
```

### 3. Environment Configuration

a. Create your own private key

```sh
openssl genrsa -out private_key.pem 2048
```

b. Create public key from that private key

```sh
openssl rsa -in private_key.pem -pubout -out public_key.pem
```

c. Convert private key to base64 string

```sh
base64 -i private_key.pem
```

d. Create a `.env` file in the root directory:

```bash
cp env.example .env
```

e. Update the PRIVATE_KEY ENV var with base64 private key.

### 4. Supabase Setup

We are using Supabase for authentication in the chatty-ui:

```bash
# Navigate to supabase folder
cd supabase

# Copy environment example
cp env.example .env

# Edit .env file with your configuration
# Then start Supabase local development
npx supabase start

# Return to project root
cd ..
```

Note: Make sure Docker is running before starting Supabase.

### 5. Database Setup

```bash
# Generate Prisma client
pnpm prisma:generate

# Run migrations
pnpm prisma:migrate

# Open Prisma Studio (optional)
pnpm prisma:studio
```

## Running the Application

### Development Mode

```bash
# Start with hot-reload
pnpm dev
```

### Production Mode

```bash
# Build the application
pnpm build

# Start production server
pnpm start
```

The API will be available at `http://localhost:5588`

## Docker Setup

### Build Docker Image

```bash
# Build using the provided script (recommended for prod build only)
./build.sh
```

### Run with Docker Compose

First, create the external Docker network:

```bash
# Create the rumsan network (required; one time only)
docker network create rumsan
```

Then start the services:

```bash
# Start all services (app, postgres, qdrant, ollama)
docker compose up -d

# Stop services
docker compose down

# Stop and remove volumes
docker compose down -v
```

### Docker Commands

```bash
# Rebuild specific service
docker compose up -d --build app

# Access container shell
docker exec -it chatty-be sh

# View container logs
docker logs chatty-be -f
```

## Code Quality & Formatting

This project uses **Husky** to ensure code quality before commits and pushes.

### Git Hooks

#### Pre-commit Hook

Runs automatically when you commit:

- ✅ Formats staged files with **Prettier**
- ✅ Fixes auto-fixable **ESLint** issues
- ✅ Only processes staged files (fast)

#### Pre-push Hook

Runs automatically before pushing to remote:

- ✅ Formats all TypeScript files
- ✅ Checks for linting errors across the codebase
- ✅ Blocks push if there are linting errors

### Manual Commands

```bash
# Format code with Prettier
pnpm format

# Check formatting without fixing
pnpm format:check

# Run ESLint check
pnpm lint

# Fix ESLint issues
pnpm lint:fix

# Run both formatting and linting fixes
pnpm fix
```

### Code Style Rules

- **Line Length**: 100 characters (imports can exceed this limit)
- **Quotes**: Single quotes
- **Trailing Comma**: All
- **TypeScript**: Strict type checking enabled

## API Documentation

Once the application is running, access the Swagger documentation at:

```
http://localhost:5588/api/docs
```

### Health Check

Verify all services are running properly by visiting the following url in the browser:

```
http://localhost:5588/api/v1/rag/health
```

Expected response:

```json
{
  "data": {
    "qdrant": true,
    "ollama": true,
    "embeddingModel": true,
    "chatModel": true
  }
}
```

All values should be `true` for the system to function correctly.


# Organization Backup & Restore Scripts

These scripts allow you to safely back up and restore all data for a single organization from a **Supabase/Postgres** database running inside a Docker container. 

The workflow is strictly **Organization-ID based**, ensuring accuracy even when multiple organizations share the same name.

---

## 🛠 Prerequisites

Before running the scripts, ensure your environment meets the following requirements:

* **Docker:** Installed and currently running.
* **Permissions:** You must have permission to execute `docker exec`.
* **Environment:** The Supabase Postgres container must be active.
* **Shell:** Bash shell (Linux / macOS).
* **Tools:** `psql` must be available inside the container (default for Supabase).

---

## 📋 Scripts Overview

| Script | Purpose |
| :--- | :--- |
| `organization-backup.sh` | Export all data belonging to one specific organization. |
| `organization-restore.sh` | Merge a backup directory into an existing database. |

---

## 📤 Backup Script

### What it does
* Backs up only **one organization** (targeted by UUID).
* Produces a timestamped backup directory containing CSV files for:
    * `organizations` & `organization_members`
    * `workspaces` & workspace-scoped data
    * `MCP` servers & tools
    * Related `auth.users`

### Usage
```bash
./organization-backup.sh <organization_id> [container] [db] [db_user]
```

File Directory
```
backups/
└── org_orgid_2026-02-02_14-30-01/
    ├── organizations.csv
    ├── organization_members.csv
    ├── workspaces.csv
    ├── documents.csv
    ├── auth_users.csv
    ├── mcp_servers.csv
    ├── schema.sql
    └── ...
```
---

## 📤 Restore Script

### Functionality
*The restore script performs a Merge Operation. It uses temporary staging tables to move data into the production schema.

*Uses ON CONFLICT (id) DO NOTHING to prevent primary key errors.

*Safety First: It will never delete or overwrite existing records.

### Usage
```bash
./organization-restore.sh <backup_dir> [container] [db] [db_user]
```
