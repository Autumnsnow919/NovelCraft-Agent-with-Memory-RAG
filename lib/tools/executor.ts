
import { DBSync } from "../memory/db-sync";
import { FileSystemMemory } from "../memory/file-system";
import path from "path";
import fs from "fs";
import { getNovelRoot } from "../memory/novel-fs";
import { prisma } from "../prisma";

export async function executeTool(novelId: string, toolName: string, args: any): Promise<string> {
  console.log(`[ToolExecutor] Executing ${toolName} for novel ${novelId}`, args);

  try {
    switch (toolName) {
      case "create_chapter":
        return await createChapter(novelId, args);
      case "preview_chapter":
        // This tool doesn't actually write to DB/Disk.
        // It serves as a signal to the Frontend to render an Approval UI.
        // The content is passed in args, so it's already in the chat history/stream.
        return "Preview generated. Waiting for user approval.";
      case "update_memory":
        return await updateMemory(novelId, args);
      case "read_file":
        return await readFile(novelId, args);
      default:
        return `Error: Unknown tool '${toolName}'`;
    }
  } catch (e: any) {
    console.error(`[ToolExecutor] Error executing ${toolName}:`, e);
    return `Error executing ${toolName}: ${e.message}`;
  }
}

async function createChapter(novelId: string, args: { title: string, content?: string }) {
  // 1. Determine next chapter number
  const chapters = await prisma.chapter.findMany({
    where: { novelId },
    orderBy: { chapterNo: 'desc' },
    take: 1
  });
  const nextNo = (chapters[0]?.chapterNo || 0) + 1;

  // 2. Create in DB
  const chapter = await prisma.chapter.create({
    data: {
      novelId,
      chapterNo: nextNo,
      title: args.title,
      content: args.content || ""
    }
  });

  // 3. Write to Disk
  FileSystemMemory.saveChapter(novelId, nextNo, args.content || "");
  
  // 4. Sync
  await DBSync.syncChapter(novelId, nextNo, args.title);

  return `Success: Created Chapter ${nextNo}: "${args.title}". ID: ${chapter.id}`;
}

async function updateMemory(novelId: string, args: { type: string, action: string, content: string }) {
  const { type, action, content } = args;
  
  if (!['bible', 'style', 'characters', 'timeline', 'ledger'].includes(type)) {
    return `Error: Invalid memory type '${type}'`;
  }

  let currentContent = FileSystemMemory.readCoreMemory(novelId, type as any) || "";
  let newContent = content;

  if (action === "append") {
    // Determine separator based on type
    if (type === "bible" || type === "style") {
        newContent = currentContent + "\n\n" + content;
    } else {
        // JSON Array append
        try {
            // Ensure content is valid JSON before parsing currentContent
            let itemsToAdd;
            try {
                const parsedContent = JSON.parse(content);
                itemsToAdd = Array.isArray(parsedContent) ? parsedContent : [parsedContent];
            } catch (e) {
                // Try to relax parsing if it's a single object without braces or something (unlikely but good to be safe)
                // Actually, let's just fail if invalid JSON, but provide better error
                 return `Error: Content is not valid JSON. Please provide a valid JSON object or array.`;
            }

            const currentArr = JSON.parse(currentContent || "[]");
            
            // Check for duplicates based on ID if available
            // This is a simple merge strategy
            for (const item of itemsToAdd) {
                const index = currentArr.findIndex((exist: any) => exist.id && exist.id === item.id);
                if (index !== -1) {
                    // Update existing
                    currentArr[index] = { ...currentArr[index], ...item };
                } else {
                    // Add new
                    currentArr.push(item);
                }
            }
            
            newContent = JSON.stringify(currentArr, null, 2);
        } catch (e) {
            return `Error: Failed to process JSON memory update.`;
        }
    }
  } else if (action === "patch") {
       // Treat patch same as append for JSON (merge logic above handles it)
       if (type === "bible" || type === "style") {
           return "Error: 'patch' not supported for markdown files. Use 'append' or 'overwrite'.";
       }
       // Redirect to append logic which now handles merge
       return await updateMemory(novelId, { ...args, action: 'append' });
  }

  FileSystemMemory.updateCoreMemory(novelId, type as any, newContent);
  await DBSync.syncCoreMemory(novelId, type as any);

  return `Success: Updated ${type} memory.`;
}

async function readFile(novelId: string, args: { path: string }) {
  const root = getNovelRoot(novelId);
  const targetPath = path.join(root, args.path);
  
  // Security check: ensure path is within novel root
  if (!targetPath.startsWith(root)) {
    return "Error: Access denied. Cannot read files outside novel directory.";
  }

  if (!fs.existsSync(targetPath)) {
    // Try padded version for chapters
    if (args.path.startsWith('chapters/')) {
        const basename = path.basename(args.path);
        const dirname = path.dirname(args.path);
        const namePart = basename.replace('.md', '');
        
        if (!isNaN(parseInt(namePart))) {
            const paddedName = parseInt(namePart).toString().padStart(3, '0') + '.md';
            const paddedPath = path.join(root, dirname, paddedName);
            if (fs.existsSync(paddedPath)) {
                const content = fs.readFileSync(paddedPath, 'utf8');
                return content.slice(0, 5000) + (content.length > 5000 ? "\n... (truncated)" : "");
            }
        }
    }
    return `Error: File '${args.path}' not found.`;
  }

  const content = fs.readFileSync(targetPath, 'utf-8');
  // Truncate if too long?
  return content.slice(0, 5000) + (content.length > 5000 ? "\n... (truncated)" : "");
}
