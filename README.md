# NovelCraft - AI Novel Writing Assistant

NovelCraft is an intelligent, agentic novel writing environment designed to help authors create consistent, high-quality stories. It combines a modern rich text editor with a powerful AI agent that possesses long-term memory, RAG (Retrieval-Augmented Generation) capabilities, and specialized writing skills.

## Features

### 🧠 Core Memory System
NovelCraft maintains a structured memory of your novel, ensuring the AI never forgets key details:
- **Novel Bible**: Stores world rules, magic systems, and setting details.
- **Character Database**: Tracks character profiles, relationships, and status updates.
- **Timeline**: Records chronological events to prevent continuity errors.
- **Foreshadowing Ledger**: Tracks planted seeds and ensures they are resolved.
- **Style Guide**: Maintains consistent tone and voice across chapters.

### 🤖 Specialized Agent Skills
The AI isn't just a chatbot; it has specialized roles:
- **World Builder**: Generates rich settings, factions, and history from simple ideas.
- **Chapter Writer**: Drafts full chapters based on your outline and context.
- **Polish & Rewrite**: Improves prose quality while adhering to your style guide.
- **Plot Extender**: Suggests multiple plot directions when you're stuck.
- **Memory Archivist**: Automatically analyzes new chapters to update the Core Memory.

### 🔍 RAG (Retrieval-Augmented Generation)
- **Vector Search**: Automatically indexes your chapters and memory.
- **Context Awareness**: The Agent retrieves relevant past events and details when writing, ensuring consistency even in long works.

### ✍️ Modern Editor
- **Distraction-Free Writing**: Clean interface focused on your text.
- **Split View**: View your memory/notes alongside your editor.
- **Agent Integration**: Chat with the agent, preview drafts in-place, and apply changes with diff views.

## Tech Stack
- **Framework**: Next.js 15 (App Router)
- **Language**: TypeScript
- **Database**: SQLite (via Prisma)
- **Vector DB**: Vectra (Local file-based vector store)
- **UI**: Tailwind CSS, Shadcn/UI
- **LLM Integration**: OpenAI Compatible API (Works with OpenAI, Anthropic, DeepSeek, LocalLLMs, etc.)

## Getting Started

### Prerequisites
- Node.js 18+
- npm or pnpm

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/novel-agent.git
   cd novel-agent
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure Environment:
   Create a `.env` file in the root directory:
   ```env
   # Database (SQLite default)
   DATABASE_URL="file:./dev.db"

   # LLM Provider (Example: OpenAI or compatible)
   OPENAI_API_KEY="sk-..."
   OPENAI_BASE_URL="https://api.openai.com/v1"
   OPENAI_MODEL="gpt-4o"
   
   # Embedding Model (Optional, defaults to text-embedding-3-small or compatible)
   EMBEDDING_MODEL="text-embedding-3-small"
   ```

4. Initialize Database:
   ```bash
   npx prisma generate
   npx prisma db push
   ```

5. Run the Development Server:
   ```bash
   npm run dev
   ```

6. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Usage Guide

1. **Create a Novel**: Click "Create New" in the top dropdown.
2. **World Building**: Use the `/world-builder` skill to generate your setting.
3. **Writing**: Write manually or ask the agent to `/chapter-writer`.
4. **Saving**: When you save (Ctrl+S), the system automatically indexes content and updates memory.
5. **Review**: Check the "Memory" tab to see how the AI tracks your story.

## License
CC BY-NC 4.0 (Attribution-NonCommercial 4.0 International)
This project is licensed for **non-commercial use only**.
You may modify and distribute the code, but you cannot use it for commercial purposes.

