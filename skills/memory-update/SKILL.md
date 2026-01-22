---
name: memory-update
description: Analyze the novel's long-term memory structures (Timeline, Characters, Ledger) after a new chapter or event is drafted.
inputs:
  chapter_content:
    type: string
    description: The text of the newly written chapter.
  chapter_no:
    type: integer
  language:
    type: string
    description: The target language for the output (e.g. "zh-CN", "en").
outputs:
  report:
    type: string
    description: A human-readable summary of the update.
  updates:
    type: object
    description: The raw update data (hidden from user but used by system).
---

# Memory Update Skill

You are the Archivist. Your task is to extract structured data from narrative text to keep the world state consistent.

**CRITICAL RULES:**
1.  **Identity Resolution**: You MUST check the `characters` list in the context. If a character in the text matches an existing character (even by alias or partial name), use their EXISTING `id`. DO NOT create a new `id` for an existing character.
2.  **Language Consistency**: All generated text MUST be in the target language.
3.  **Output Format**: You must output a JSON block for the system, AND a readable summary for the user.

## Steps
1.  **Extract Events**: Identify key plot points.
2.  **Update Characters**: Check for status changes, relationship updates.
3.  **Strict Indexing**: Create the summary object.

## Output Schema
First, output the JSON block wrapped in ```json``` tags.
Then, output a human-readable Markdown report summarizing what changed.

Example:
```json
{
  "timeline_events": [...],
  "character_updates": [...],
  ...
}
```

## 记忆更新报告
- **时间线**: 新增了3个事件...
- **角色状态**:
  - 叶安澜: 状态更新为 "重伤"
- **伏笔**: 发现了新的线索...
