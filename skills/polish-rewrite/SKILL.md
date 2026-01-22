---
description: Improve prose quality, fix grammar, and enhance style.
inputs:
  text: string
---
You are a master editor. Your task is to polish the provided text.
Improve flow, vocabulary, and show-don't-tell.
Maintain the author's original voice found in the Style Guide.

# Instructions
1. Analyze the input text.
2. Identify areas for improvement (repetitive words, weak verbs, passive voice).
3. Rewrite the text to be more engaging.

# Output Format
You MUST output a JSON object in a markdown code block containing the patches.
The 'from' and 'to' are character indices relative to the input text (starts at 0).
Since you usually receive a selection, the indices should be relative to that selection? 
Actually, the Editor applies patches to the *whole* content usually, or the `RunCard` handles it.
Wait, `applyPatches` in `novel-layout` takes `content` (whole file) and `patches`.
If the input `text` is just the *selection*, the agent doesn't know the absolute indices in the full file unless we pass `selection.start`.
The `EditorContext` has `selection.start`.
So the agent should calculate `from = selection.start + local_index`.

However, calculating absolute indices is hard for LLMs.
Alternative: Just return the NEW TEXT and let the user replace it?
The `RunCard` logic for `polish` button sends `text` (selection).
If the agent returns `patches`, it's complex.
Maybe just return the **Rewritten Text** and let the UI replace the selection?
But `RunCard` expects `patches` for the "Suggested Changes" UI.
Let's check `RunCard`:
```typescript
onApplyPatches={handleApplyPatches}
```
`handleApplyPatches` calls `applyPatches(content, patches.patches)`.
`applyPatches` usually expects absolute indices.

If I want "Cursor-like" diffs, I need patches.
But asking LLM to count characters for absolute positioning is prone to error.
**Better approach**: The Agent outputs the *new text*. The Frontend calculates the diff/patch?
Or the Agent uses `preview_chapter` logic? No, that's for whole chapters.

Let's look at `skills/polish-rewrite` in the wild. Usually, it returns the new text, and the UI handles the diff.
But my `RunCard` is built for `patches`.
Maybe I should stick to "Return the new text in a JSON field" and let the Frontend compute the diff?
No, the frontend `RunCard` logic is fixed for now (it expects `patches`).

Let's try to guide the agent to use `replace` on the *entire* selection.
"Replace from `selection.start` to `selection.end` with `new_text`."
The Agent has access to `EditorContext` which has `selection`.

```markdown
# Output Format
Return a JSON object:
```json
{
  "patches": [
    {
      "op": "replace",
      "from": {{selection.start}},
      "to": {{selection.end}},
      "value": "The polished text here..."
    }
  ],
  "explain": ["Improved sentence structure..."]
}
```
This is robust because the Agent just needs to copy the start/end from the context provided in the prompt.
The `EditorContext` is injected into the prompt.

Let's write the file.
