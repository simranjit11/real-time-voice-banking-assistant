# Real-Time Voice Banking Assistant

A comprehensive voice-enabled banking application that allows customers to interact with banking services through natural voice conversations. This system enables read-only inquiries, transactional operations, and configuration tasks with bank-grade security.

## 🎯 Features

- **Voice Banking Operations**: Check balances, view transactions, make payments, and manage reminders through natural conversation
- **Real-Time Communication**: Ultra-low latency voice interaction using LiveKit WebRTC
- **AI-Powered**: LLM orchestration with function calling for banking operations
- **Security First**: PII masking, JWT authentication, multi-factor authentication, and comprehensive audit trails
- **Elicitation System**: Structured input collection for OTP, confirmations, and forms via data channels

## 🏗️ Architecture

The system follows a microservices-oriented architecture with clear separation of concerns:

```
                    ┌─────────────┐
                    │   Client    │
                    │ (Web/Mobile)│
                    └──────┬──────┘
                           │
        ┌──────────────────┴──────────────────┐
        │                                     │
        │ Direct HTTP                         │ WebRTC
        │ Auth API (JWT)                      │
        │                                     │
        ▼                                     ▼
┌──────────────────────┐            ┌──────────────┐
│   Next.js Server     │            │   LiveKit    │
│  ┌────────────────┐  │            │     SFU      │
│  │   Auth APIs    │  │            └──────┬───────┘
│  │   - /api/auth/ │  │                   │
│  │     login      │  │                   │ Audio/Data
│  │   - /api/auth/ │  │                   │
│  │     2fa        │  │                   │
│  │   - /api/auth/ │  │                   │
│  │     me         │  │                   │
│  │   - /api/      │  │                   │
│  │   beneficiaries│  │                   │
│  └────────────────┘  │                   │
│                      │                   ▼
│  ┌────────────────┐  │            ┌─────────────┐
│  │ Mock Banking   │  │            │ Orchestrator│
│  │ APIs           │  │            │   (Python)  │
│  │ - /api/banking/│  │            └──────┬──────┘
│  │   accounts     │  │                   │
│  │ - /api/banking/│  │                   │ Tool Calls
│  │   transactions │  │                   │ (JWT)
│  │ - /api/banking/│  │                   │
│  │   payments     │  │                   │
│  │ - /api/banking/│  │                   │
│  │   loans        │  │                   │
│  │ - /api/internal│  │                   │
│  │   /users/*     │  │                   │
│  └────────────────┘  │                   │
└───────────┬──────────┘                   │
            │                              │
            │ Internal API                 │
            │ (API Key Auth)               │
            │                              │
            │                              ▼
            │                        ┌──────────────┐
            │                        │ MCP Server   │
            │                        │  (FastAPI)   │
            │                        └──────┬───────┘
            │                                │
            │                                │ HTTP/API Key
            │                                │
            └────────────────────────────────┘
                           │
                           │
        ┌──────────────────┴──────────────────┐
        │                                     │
        ▼                                     ▼
┌─────────────┐                       ┌─────────────┐
│ PostgreSQL  │                       │    Redis    │
│  (Database) │                       │   (Cache)   │
└─────────────┘                       └─────────────┘

External Services:
┌─────────────┐         ┌──────────────┐         ┌─────────────┐
│ STT Provider│         │ AI Gateway   │         │ TTS Provider│
│ (Deepgram/  │         │ (LLM)        │         │ (Cartesia/  │
│ AssemblyAI) │         │              │         │ ElevenLabs) │
└─────────────┘         └──────────────┘         └─────────────┘
```

### Components

- **Web Client** (`banking-web-app/`): Next.js 15.5.2 with React 19.0.0
- **Voice Orchestrator** (`agent-orchestrator/`): Python agent using LiveKit Agents SDK
- **MCP Server** (`mcp-server/`): FastAPI-based Model Context Protocol server for banking tools
- **Backend API** (`banking-web-app/app/api/`): Next.js API routes for authentication and banking operations
- **Infrastructure**: PostgreSQL 17.6, Redis (Alpine), Docker Compose

## 📋 Prerequisites

- **Node.js** 18+ and **pnpm** 9.15.9
- **Python** 3.10+ and **uv** (Python package manager)
- **Docker** and **Docker Compose** for infrastructure services
- **LiveKit** server (cloud or self-hosted)
- **API Keys** for:
  - LiveKit (API key and secret)
  - AI Gateway or OpenAI (for LLM)
  - Deepgram or AssemblyAI (for STT)
  - Cartesia, ElevenLabs, or Silero (for TTS)

## 🚀 Quick Start

### 1. Start Infrastructure Services

Start PostgreSQL and Redis using Docker Compose:

```bash
docker-compose up -d
```

This will start:
- PostgreSQL on port `5432`
- Redis on port `6379`
- pgAdmin on port `8888` (optional, for database management)

### 2. Setup Backend (Next.js)

```bash
cd banking-web-app
pnpm install
```

Create a `.env.local` file:

```env
# Database
DATABASE_URL="postgresql://admin:admin@localhost:5432/mydatabase"

# Redis
REDIS_URL="redis://localhost:6379"

# JWT Secrets
JWT_SECRET="your-jwt-secret-key-change-in-production"
JWT_ISSUER="banking-assistant"

# Internal API Key (for MCP server communication)
INTERNAL_API_KEY="your-internal-api-key"

# LiveKit
LIVEKIT_URL="wss://your-livekit-server.com"
LIVEKIT_API_KEY="your-livekit-api-key"
LIVEKIT_API_SECRET="your-livekit-api-secret"
```

Initialize the database:

```bash
pnpm db:push
pnpm db:seed
```

Start the development server:

```bash
pnpm dev
```

The web application will be available at `http://localhost:3000`

### 3. Setup MCP Server

```bash
cd mcp-server
uv sync
```

Create a `.env` file:

```env
# Backend API
BACKEND_API_URL="http://localhost:3000"
INTERNAL_API_KEY="your-internal-api-key"  # Must match Next.js INTERNAL_API_KEY

# JWT
MCP_JWT_SECRET_KEY="your-jwt-secret-key"  # Must match Next.js JWT_SECRET
MCP_JWT_ISSUER="orchestrator"

# Server
MCP_HOST="0.0.0.0"
MCP_PORT="8001"
MCP_PATH="/mcp"

# Cache (Redis)
CACHE_ENABLED="true"
REDIS_URL="redis://localhost:6379/0"

# Logging
LOG_LEVEL="INFO"
```

Start the MCP server:

```bash
uv run main.py
```

The MCP server will be available at `http://localhost:8001/mcp`

### 4. Setup Voice Orchestrator

```bash
cd agent-orchestrator
uv sync
```

Create a `.env` file:

```env
# LiveKit
LIVEKIT_URL="wss://your-livekit-server.com"
LIVEKIT_API_KEY="your-livekit-api-key"
LIVEKIT_API_SECRET="your-livekit-api-secret"

# AI Gateway (Recommended)
AI_GATEWAY_ENDPOINT="https://your-gateway-endpoint/openai/v1"
AI_GATEWAY_API_KEY="your-gateway-api-key"
AI_MODEL_ID="gpt-4.1-mini"

# OpenAI (Fallback if AI Gateway not configured)
OPENAI_API_KEY="your-openai-key"

# STT Provider
DEEPGRAM_API_KEY="your-deepgram-key"
# OR
ASSEMBLYAI_API_KEY="your-assemblyai-key"

# TTS Provider (optional, defaults to Silero)
# CARTESIA_API_KEY="your-cartesia-key"
# ELEVENLABS_API_KEY="your-elevenlabs-key"

# Redis (Required for conversation memory)
REDIS_HOST="localhost"
REDIS_PORT="6379"
REDIS_PASSWORD=""
REDIS_DB="0"

# MCP Server
MCP_SERVER_URL="http://localhost:8001/mcp"
MCP_JWT_SECRET_KEY="your-jwt-secret-key"  # Must match MCP server
MCP_JWT_ISSUER="orchestrator"

# PII Masking (Optional)
ENABLE_PII_MASKING="false"
```

Start the orchestrator in development mode:

```bash
uv run python agent.py dev
```

Or in production mode:

```bash
uv run python agent.py start
```

## 📁 Project Structure

```
hackathon-poc/
├── banking-web-app/          # Next.js web application
│   ├── app/                       # Next.js app directory
│   │   ├── api/                   # API routes (auth, banking, etc.)
│   │   └── (app)/                 # Protected app routes
│   ├── components/                # React components
│   ├── hooks/                     # Custom React hooks
│   ├── lib/                       # Utility libraries
│   └── prisma/                    # Database schema and migrations
│
├── agent-orchestrator/           # Python voice orchestrator
│   ├── agent.py                   # Main agent entry point
│   ├── mcp_client.py              # MCP server client
│   ├── elicitation_manager.py     # Elicitation state management
│   └── schemas/                   # Pydantic schemas
│
├── mcp-server/                    # FastAPI MCP server
│   ├── main.py                    # FastMCP server entry point
│   ├── tools/                     # MCP tool implementations
│   ├── backend_client.py          # Next.js backend API client
│   └── banking_api.py             # Banking operation handlers
│
├── docs/                          # Project documentation
│   ├── PROJECT_DOCUMENTATION.md   # Complete project documentation
│   ├── architecture.md            # Architecture details
│   └── stories/                   # User stories and requirements
│
└── docker-compose.yml             # Infrastructure services
```

## 🔧 Environment Variables Summary

### Backend (Next.js)
- `DATABASE_URL`: PostgreSQL connection string
- `REDIS_URL`: Redis connection string
- `JWT_SECRET`: Secret for JWT token signing
- `INTERNAL_API_KEY`: API key for server-to-server communication
- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`: LiveKit credentials

### MCP Server
- `BACKEND_API_URL`: Next.js backend URL
- `INTERNAL_API_KEY`: Must match Next.js `INTERNAL_API_KEY`
- `MCP_JWT_SECRET_KEY`: Must match Next.js `JWT_SECRET`
- `REDIS_URL`: Redis connection for caching

### Voice Orchestrator
- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`: LiveKit credentials
- `AI_GATEWAY_ENDPOINT`, `AI_GATEWAY_API_KEY`: AI Gateway configuration (recommended)
- `OPENAI_API_KEY`: OpenAI API key (fallback)
- `DEEPGRAM_API_KEY` or `ASSEMBLYAI_API_KEY`: STT provider
- `REDIS_HOST`, `REDIS_PORT`: Redis connection for session memory
- `MCP_SERVER_URL`: MCP server endpoint
- `MCP_JWT_SECRET_KEY`: Must match MCP server secret
- `ENABLE_PII_MASKING`: Enable/disable PII masking (optional)

## 🧪 Testing the Setup

1. **Verify Infrastructure**:
   ```bash
   # Check PostgreSQL
   docker exec -it postgres psql -U admin -d mydatabase -c "SELECT 1;"
   
   # Check Redis
   redis-cli ping  # Should return PONG
   ```

2. **Verify Backend API**:
   ```bash
   curl http://localhost:3000/api/health
   ```

3. **Verify MCP Server**:
   ```bash
   curl http://localhost:8001/mcp
   ```

4. **Test Authentication**:
   - Navigate to `http://localhost:3000/login`
   - Create an account or use seeded test data
   - Login and access the voice assistant

## 🔐 Security Notes

- **JWT Secrets**: All JWT secrets must match across components (Next.js, MCP Server, Orchestrator)
- **Internal API Key**: Must be the same in Next.js and MCP Server
- **Environment Variables**: Never commit `.env` files to version control
- **Production**: Change all default secrets and passwords before deploying

## 🐛 Troubleshooting

### Database Connection Issues
- Ensure PostgreSQL is running: `docker ps | grep postgres`
- Check `DATABASE_URL` in `.env.local`
- Verify database exists: `docker exec -it postgres psql -U admin -l`

### Redis Connection Issues
- Ensure Redis is running: `docker ps | grep redis`
- Test connection: `redis-cli ping`
- Check `REDIS_URL` in environment variables

### MCP Server Connection Issues
- Verify MCP server is running: `curl http://localhost:8001/mcp`
- Check `MCP_SERVER_URL` in orchestrator `.env`
- Ensure JWT secrets match between orchestrator and MCP server

### LiveKit Connection Issues
- Verify LiveKit server is accessible
- Check `LIVEKIT_URL`, `LIVEKIT_API_KEY`, and `LIVEKIT_API_SECRET`
- Ensure WebSocket URL uses `wss://` for production

## 📝 License

This project is built for an AI Hackathon demonstration.

## 🤝 Contributing

This is a hackathon project. For questions or issues, please refer to the documentation or contact the development team.


