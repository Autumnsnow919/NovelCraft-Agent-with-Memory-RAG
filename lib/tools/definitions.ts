
export interface Tool {
  name: string;
  description: string;
  parameters: Record<string, any>;
}

export const TOOLS: Tool[] = [
  {
    name: "preview_chapter",
    description: "Generate a PREVIEW of a new chapter for user approval. Use this BEFORE 'create_chapter'.",
    parameters: {
      type: "object",
      properties: {
        title: {
          type: "string",
          description: "The title of the chapter",
        },
        content: {
          type: "string",
          description: "The full markdown content of the chapter",
        },
      },
      required: ["title", "content"],
    },
  },
  {
    name: "create_chapter",
    description: "Create a new chapter in the novel.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "The title of the new chapter" },
        content: { type: "string", description: "Initial content of the chapter (optional)" }
      },
      required: ["title"]
    }
  },
  {
    name: "update_memory",
    description: "Update the novel's memory (Bible, Style, Characters, etc).",
    parameters: {
      type: "object",
      properties: {
        type: { type: "string", enum: ["bible", "style", "characters", "timeline", "ledger"] },
        action: { type: "string", enum: ["append", "overwrite", "patch"] },
        content: { type: "string", description: "The content to update" }
      },
      required: ["type", "action", "content"]
    }
  },
  {
    name: "read_file",
    description: "Read the content of a specific memory file or chapter.",
    parameters: {
      type: "object",
      properties: {
        path: { type: "string", description: "Path to file (relative to novel root)" }
      },
      required: ["path"]
    }
  }
];

export function getToolDefinitions(): string {
  return TOOLS.map(t => {
    return `## ${t.name}
Description: ${t.description}
Parameters: ${JSON.stringify(t.parameters, null, 2)}
Usage: 
<tool_code>
console.log("${t.name}", { ...args })
</tool_code>
`;
  }).join('\n');
}
