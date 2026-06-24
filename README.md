# Streaming Chat Interface with LLM Tool Visualization

## Overview
This is a full-stack, real-time chat application designed to visualize Large Language Model (LLM) tool usage as it happens.

The application uses:
- **Frontend**: React (Vite), Zustand for state management, Tailwind/Vanilla CSS for UI.
- **Backend**: Node.js/Express for proxying and executing tools.
- **Protocol**: Server-Sent Events (SSE) for token-by-token streaming.

## Setup Instructions

1. **Clone the repository.**
2. **Environment Configuration**: Copy the `.env.example` file to `.env` and fill in your `LLM_API_KEY`.
   ```bash
   cp .env.example .env
   ```
3. **Run the Application**: 
   ```bash
   docker-compose up --build -d
   ```
4. **Access**: 
   - Frontend: `http://localhost:3000`
   - Backend API: `http://localhost:4000`

## Tools Implemented
- `calculator`: Performs basic math securely without `eval()`.
- `get_current_time`: Returns the time for a specified timezone.
- `search_knowledge_base`: Semantic search over pre-defined documents.
