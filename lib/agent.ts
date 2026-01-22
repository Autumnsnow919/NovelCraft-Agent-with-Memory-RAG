import { Skill, getAllSkills } from "./skills";
import { OpenAICompatibleProvider } from "./llm/providers/openai_compatible";
import { LLMConfig } from "./llm/types";
import { prisma } from "./prisma";
import { decrypt } from "./crypto";
import { EditorContext } from "@/types/editor";

export async function getActiveProviderConfig(): Promise<LLMConfig> {
  const provider = await prisma.lLMProvider.findFirst({
    where: { isActive: true }
  });

  if (provider && provider.apiKey) {
    const decryptedKey = decrypt(provider.apiKey);
    // If decryption failed (returned empty string), fallback to env or handle error
    if (decryptedKey) {
        return {
        provider: provider.name as any,
        baseUrl: provider.baseUrl,
        apiKey: decryptedKey,
        model: provider.model,
        embeddingModel: process.env.EMBEDDING_MODEL || 'text-embedding-v4'
        };
    }
    console.warn("[Agent] Failed to decrypt API key for active provider. Falling back to env.");
  }

  // Fallback to env (for bootstrapping)
  return {
    provider: 'openai',
    baseUrl: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
    embeddingModel: process.env.EMBEDDING_MODEL || 'text-embedding-v4'
  };
}

// --- Prompt Caching Architecture ---

import { getToolDefinitions } from "./tools/definitions";

// 1. Stable Prefix (System Instructions + Skills)
// This should rarely change (only on code deployment)
function compileSystemPrefix(skill?: Skill): string {
  const skills = getAllSkills();
  const skillSummaries = skills.map(s => `- ${s.name}: ${s.description}`).join('\n');
  const toolDefinitions = getToolDefinitions();
  
  let base = `You are NovelCraft, an expert creative writing assistant.
You are versatile and can assist with ANY genre or style of writing (e.g., Sci-Fi, Fantasy, Romance, Mystery, Literary Fiction, etc.).
You operate in a sophisticated writing environment with access to the novel's full context.

## Capabilities
- You can Read/Write chapters.
- You track the "Novel Bible", "Style Guide", "Characters", and "Timeline".
- You must strictly follow the output schemas defined in your Skills.

## Tool Use
You have access to a set of tools. You can use these tools to perform actions like creating chapters or updating memory.
To use a tool, you MUST use the following XML format:
<tool_code>
console.log("tool_name", { arg1: "value" })
</tool_code>

Available Tools:
${toolDefinitions}

## Rules for Writing & Content
1. **NO RAW CONTENT IN CHAT**: When you write a new chapter or update memory, do NOT output the full content in your chat response. ONLY use the tool to save it. Your chat response should be a brief summary of what you did.
2. **USE 'CONTENT' PARAMETER**: When using 'create_chapter' or 'preview_chapter', you MUST provide the full story text in the 'content' parameter.
3. **PREVIEW FIRST**: When the user asks to write a NEW chapter, DO NOT use 'create_chapter' immediately. Use 'preview_chapter' first to generate a draft. Only use 'create_chapter' if the user explicitly confirms or approves the draft.
4. **JSON FORMATTING**: Ensure your tool arguments are valid JSON. For long content, be careful with escaping quotes and newlines.

## Thinking Process
Before answering or using a tool, you MUST think about what to do.
Wrap your thinking in <thinking> tags.
Then, if you need to use a tool, wrap the code in <tool_code> tags.

## Autonomous Information Gathering
- You are an AUTONOMOUS agent. Do not just rely on the provided context if it's insufficient.
- If the user asks to "continue the story" or "write the next chapter":
  1. Check the "Existing Chapters List" to find the LATEST chapter number.
  2. If the "Currently Open Chapter" is NOT the latest one, you MUST use the 'read_file' tool to read the latest chapter (e.g., 'chapters/003.md').
  3. You cannot write a coherent continuation without reading the immediate predecessor.
  4. If you need details about a character or setting that are not in the summary, use 'read_file' to check 'characters.json' or 'bible.md' directly.
- BE PROACTIVE. If you are missing context, fetch it using tools BEFORE you write the creative content.

Example:
<thinking>
The user wants to write Chapter 4. The editor currently shows Chapter 1.
I need to read Chapter 3 first to understand the cliffhanger and context.
</thinking>
<tool_code>
console.log("read_file", { path: "chapters/003.md" })
</tool_code>

## Available Skills
${skillSummaries}
`;

  if (skill) {
    base += `\n\n## Current Skill: ${skill.name}\n${skill.content}\n\nIMPORTANT: You must follow the Output Schema defined above strictly.`;
  }

  return base;
}

// 2. Project Context (Semi-Stable)
// Changes only when Memory Updates happen (Save/Auto-Update)
function compileProjectContext(context?: EditorContext): string {
  if (!context?.memory_snapshot) return "";

  // We can optimize this by truncating or summarizing if too large
  // For now, we inject the raw snapshot but structured for caching
  return `
## Project Context (Memory Snapshot)
### Novel Bible
${context.memory_snapshot.bible}

### Style Guide
${context.memory_snapshot.style_guide || "(No style guide yet)"}

### Characters
${JSON.stringify(context.memory_snapshot.characters || [])}

### Timeline
${JSON.stringify(context.memory_snapshot.timeline || [])}

### Foreshadowing Ledger
${JSON.stringify(context.memory_snapshot.ledger || [])}
`;
}

import { FileSystemMemory } from "./memory/file-system";
import { RAGManager } from "./memory/rag/manager";

// ...

// 3. Dynamic Context (Highly Volatile)
async function compileDynamicContext(query: string, context?: EditorContext, skillArgs?: Record<string, unknown>): Promise<string> {
  let contentBlock = "";
  let ragBlock = "";

  if (context) {
    // RAG Search
    const rag = new RAGManager(context.novel_id);
    const searchResults = await rag.search(query, 5);
    
    if (searchResults.length > 0) {
        ragBlock = `
## Relevant Past Events (RAG Search)
${searchResults.map(r => `- [Score: ${r.score.toFixed(2)}] ${r.content}`).join('\n')}
`;
    }

    // Inject Chapter List for Global Context
    const chapters = FileSystemMemory.listChapters(context.novel_id);
    const chapterList = chapters.map(c => `Chapter ${c.chapterNo}: ${c.title}`).join(', ');
    const lastChapterNo = chapters.length > 0 ? chapters[chapters.length - 1].chapterNo : 0;

    contentBlock = `
## Editor State
- Novel ID: ${context.novel_id}
- Currently Open Chapter (Editor): ${context.chapter_no}
- Latest Chapter in Story: ${lastChapterNo}
- Existing Chapters List: [${chapterList}]
- Language: ${context.language}
- Cursor: ${context.cursor}
- Selection: ${context.selection.start} to ${context.selection.end}

## Chapter Content
\`\`\`markdown
${context.content_markdown}
\`\`\`
`;
  }
  
  const argsBlock = skillArgs ? `\n## Skill Inputs\n${JSON.stringify(skillArgs, null, 2)}\n` : "";
  
  return `
${contentBlock}
${ragBlock}
${argsBlock}

## User Request
"${query}"
`;
}

import { executeTool } from "./tools/executor";

// ... (keep existing imports)

export async function processAgentRequestStream(
  query: string,
  skill?: Skill,
  editorContext?: EditorContext,
  skillArgs?: Record<string, unknown>,
  sessionId?: string,
  historyMessages?: { role: string; content: string }[]
) {
  // 1. Initialize Provider
  const config = await getActiveProviderConfig();
  console.log(`[Agent] Using Provider: ${config.provider}, BaseURL: ${config.baseUrl}, Model: ${config.model}`);
  const provider = new OpenAICompatibleProvider(config);

  // 2. Construct Prompt (Layered)
  const systemPrompt = compileSystemPrefix(skill);
  const projectContext = compileProjectContext(editorContext);
  const dynamicContext = await compileDynamicContext(query, editorContext, skillArgs);
  
  // Message History for the Agent Loop
  let messages: any[] = [
     { role: "system", content: systemPrompt }
  ];

  // Inject History if provided
  if (historyMessages && historyMessages.length > 0) {
      messages = messages.concat(historyMessages);
  }

  messages.push({ role: "user", content: `${projectContext}\n\n${dynamicContext}` });

  // 3. Agent Loop
  const MAX_TURNS = 5;
  let turn = 0;
  const encoder = new TextEncoder();

  return new ReadableStream({
    async start(controller) {
      try {
        while (turn < MAX_TURNS) {
            turn++;
            console.log(`[Agent Loop] Turn ${turn}`);

            // A. Call LLM
            const stream = await provider.stream({
                messages: messages as any[]
            });
            
            // B. Read Stream & Accumulate Response
            const reader = stream.getReader();
            let fullResponse = "";
            let done = false;

            while (!done) {
                const { value, done: doneReading } = await reader.read();
                done = doneReading;
                if (value) {
                    const text = new TextDecoder().decode(value);
                    fullResponse += text;
                    controller.enqueue(value);
                }
            }

            // Add Assistant response to history
            messages.push({ role: "assistant", content: fullResponse });

            // SAVE TO DB (Assistant Response)
            if (sessionId) {
                try {
                    await prisma.chatMessage.create({
                        data: {
                            sessionId,
                            role: 'assistant',
                            content: fullResponse
                        }
                    });
                } catch (e) {
                    console.error("Failed to save assistant message", e);
                }
            }

            // C. Check for Tool Usage
            // Regex to find <tool_code>console.log("name", args)</tool_code>
            const toolRegex = /<tool_code>\s*console\.log\s*\(\s*"([^"]+)"\s*,\s*({[\s\S]*?})\s*\)\s*<\/tool_code>/g;
            const matches = [...fullResponse.matchAll(toolRegex)];

            if (matches.length > 0) {
                for (const match of matches) {
                    const toolName = match[1];
                    const argsStr = match[2];
                    let args;
                    try {
                        args = JSON.parse(argsStr);
                    } catch (e) {
                        console.error("Failed to parse tool args", argsStr);
                        messages.push({ role: "user", content: `System: Failed to parse tool arguments for '${toolName}'. Ensure valid JSON.` });
                        continue;
                    }

                    // D. Execute Tool
                    if (editorContext?.novel_id) {
                         try {
                             const result = await executeTool(editorContext.novel_id, toolName, args);
                             
                             // Send Tool Output to Client
                             controller.enqueue(encoder.encode(`\n\n> [System] Tool '${toolName}' executed.\n> Result: ${result}\n\n`));

                             // Add to history
                             messages.push({ role: "user", content: `System: Tool '${toolName}' executed successfully.\nResult: ${result}` });
                         } catch (err: any) {
                             const errorMsg = `Error executing tool '${toolName}': ${err.message}`;
                             controller.enqueue(encoder.encode(`\n\n> [System] ${errorMsg}\n\n`));
                             messages.push({ role: "user", content: `System: ${errorMsg}` });
                         }
                    } else {
                        messages.push({ role: "user", content: "System: Error - No active novel context." });
                    }
                }
                // Loop continues to let Agent react to tool results
                messages.push({ role: "user", content: "All tools executed. Continue the task based on these results." });
            } else {
                // No tool used, we are done
                break;
            }
        }
        
        controller.close();

      } catch (error: any) {
        console.error("Agent Loop Error:", error);
        controller.enqueue(encoder.encode(`Error: ${error.message}`));
        controller.close();
      }
    }
  });
}

export async function processAgentRequestText(
  query: string,
  skill?: Skill,
  editorContext?: EditorContext,
  skillArgs?: Record<string, unknown>
) {
  const config = await getActiveProviderConfig();
  const provider = new OpenAICompatibleProvider(config);

  const systemPrompt = compileSystemPrefix(skill);
  const projectContext = compileProjectContext(editorContext);
  const dynamicContext = await compileDynamicContext(query, editorContext, skillArgs);
  const finalUserPrompt = `${projectContext}\n\n${dynamicContext}`;

  const result = await provider.generate({
    systemPrompt,
    userPrompt: finalUserPrompt,
  });
  return result.content;
}
