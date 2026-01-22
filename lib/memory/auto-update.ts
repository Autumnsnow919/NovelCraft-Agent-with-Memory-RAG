import fs from "fs";
import path from "path";
import crypto from "crypto";
import { findSkillByName } from "@/lib/skills";
import { processAgentRequestText } from "@/lib/agent";
import { DBSync } from "@/lib/memory/db-sync";
import { getNovelRoot } from "@/lib/memory/novel-fs";
import { FileSystemMemory } from "@/lib/memory/file-system";
import { EditorContext } from "@/types/editor";

function extractJson(text: string): any {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return JSON.parse(trimmed);
  const m = trimmed.match(/```json\s*([\s\S]*?)\s*```/);
  if (m) return JSON.parse(m[1]);
  throw new Error("Invalid JSON output");
}

function readJsonArray(raw: string | null): any[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function backupFile(filePath: string) {
  if (!fs.existsSync(filePath)) return;
  const bak = `${filePath}.bak`;
  fs.copyFileSync(filePath, bak);
}

import { RAGManager } from "@/lib/memory/rag/manager";

export async function runMemoryUpdateAfterSave(args: {
  novelId: string;
  chapterId: string;
  chapterNo: number;
  chapterContent: string;
  language: "zh-CN" | "en";
}) {
  const skill = findSkillByName("memory-update");
  if (!skill) throw new Error("memory-update skill not found");
  
  const rag = new RAGManager(args.novelId);
  // ... rest of code


  const bible = FileSystemMemory.readCoreMemory(args.novelId, "bible") ?? "";
  const style = FileSystemMemory.readCoreMemory(args.novelId, "style") ?? "";
  const charactersRaw = FileSystemMemory.readCoreMemory(args.novelId, "characters");
  const timelineRaw = FileSystemMemory.readCoreMemory(args.novelId, "timeline");
  const ledgerRaw = FileSystemMemory.readCoreMemory(args.novelId, "ledger");

  const editorContext: EditorContext = {
    novel_id: args.novelId,
    chapter_id: args.chapterId,
    chapter_no: args.chapterNo,
    language: args.language,
    content_markdown: args.chapterContent,
    selection: { start: 0, end: 0 },
    cursor: args.chapterContent.length,
    dirty: false,
    style_guide: style,
    memory_snapshot: {
      bible,
      characters: charactersRaw,
      timeline: timelineRaw,
      ledger: ledgerRaw,
    },
  };

  const output = await processAgentRequestText("/memory-update", skill, editorContext, {
    chapter_content: args.chapterContent,
    chapter_no: args.chapterNo,
    language: args.language,
  });

  const json = extractJson(output);
  const timelineEvents = Array.isArray(json.timeline_events) ? json.timeline_events : [];
  const characterUpdates = Array.isArray(json.character_updates) ? json.character_updates : [];
  const foreshadowing = Array.isArray(json.foreshadowing) ? json.foreshadowing : [];
  const bibleUpdates = Array.isArray(json.bible_updates) ? json.bible_updates : [];
  const styleUpdates = Array.isArray(json.style_updates) ? json.style_updates : [];
  const summary = json.summary || {};

  const root = getNovelRoot(args.novelId);
  const timelinePath = path.join(root, "timeline.json");
  const charactersPath = path.join(root, "characters.json");
  const ledgerPath = path.join(root, "foreshadowing_ledger.json");
  const biblePath = path.join(root, "novel_bible.md");
  const stylePath = path.join(root, "style_guide.md");
  const chapterSummaryPath = path.join(root, "chapter_memory", `${String(args.chapterNo).padStart(3, "0")}.json`);

  const timeline = readJsonArray(timelineRaw);
  for (const e of timelineEvents) {
    timeline.push({
      id: crypto.randomUUID(),
      chapterNo: args.chapterNo,
      ...e,
    });
  }

  const characters = readJsonArray(charactersRaw);
  for (const u of characterUpdates) {
    if (!u || typeof u !== "object") continue;
    const id = String((u as any).id || "");
    const field = String((u as any).field || "");
    if (!id || !field) continue;
    const newValue = (u as any).new_value;
    let found = characters.find((c: any) => c && typeof c === "object" && String(c.id || "") === id);
    if (!found) {
      found = { id, name: id };
      characters.push(found);
    }
    (found as any)[field] = newValue;
  }

  const ledger = readJsonArray(ledgerRaw);
  for (const f of foreshadowing) {
    if (!f || typeof f !== "object") continue;
    const action = String((f as any).action || "");
    if (action === "add") {
      ledger.push({
        id: `f_${Date.now()}_${Math.random().toString(16).slice(2)}`,
        status: (f as any).status || "planted",
        description: (f as any).description || "",
        chapterNo: args.chapterNo,
      });
    } else if (action === "resolve") {
      const id = String((f as any).id || "");
      const item = ledger.find((x: any) => x && typeof x === "object" && String(x.id || "") === id);
      if (item) {
        (item as any).status = "resolved";
        (item as any).resolution = (f as any).resolution || "";
      }
    }
  }

  // Bible Updates (Append only for now)
  if (bibleUpdates.length > 0) {
    let newBible = bible;
    newBible += `\n\n## Updates from Chapter ${args.chapterNo}\n`;
    for (const update of bibleUpdates) {
       newBible += `- ${update}\n`;
    }
    fs.writeFileSync(biblePath, newBible, "utf8");
    await DBSync.syncCoreMemory(args.novelId, "bible");
    // Sync RAG
    await rag.indexMemory("bible", newBible);
  }

  // Style Updates (Append only for now)
  if (styleUpdates.length > 0) {
    let newStyle = style;
    newStyle += `\n\n## Updates from Chapter ${args.chapterNo}\n`;
    for (const update of styleUpdates) {
       newStyle += `- ${update}\n`;
    }
    fs.writeFileSync(stylePath, newStyle, "utf8");
    await DBSync.syncCoreMemory(args.novelId, "style");
    // Sync RAG
    await rag.indexMemory("style", newStyle);
  }

  // Write other files
  backupFile(timelinePath);
  backupFile(charactersPath);
  backupFile(ledgerPath);

  fs.writeFileSync(timelinePath, JSON.stringify(timeline, null, 2), "utf8");
  fs.writeFileSync(charactersPath, JSON.stringify(characters, null, 2), "utf8");
  fs.writeFileSync(ledgerPath, JSON.stringify(ledger, null, 2), "utf8");
  fs.writeFileSync(chapterSummaryPath, JSON.stringify(summary, null, 2), "utf8");

  await DBSync.syncCoreMemory(args.novelId, "timeline");
  await DBSync.syncCoreMemory(args.novelId, "characters");
  await DBSync.syncCoreMemory(args.novelId, "ledger");
  
  // Sync Structured Data to RAG (serialized)
  await rag.indexMemory("characters", JSON.stringify(characters));
  await rag.indexMemory("timeline", JSON.stringify(timeline));
  
  // Also index the rich summary
  await DBSync.syncChapterSummary(args.novelId, args.chapterNo, summary);

  return { summary, updated: true };
}
