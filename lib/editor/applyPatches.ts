import { Patch } from "@/types/editor";

export function applyPatches(content: string, patches: Patch[]): string {
  // Sort patches by position descending to avoid index shifting
  const sorted = [...patches].sort((a, b) => b.from - a.from);
  
  let result = content;

  for (const p of sorted) {
    if (p.op === 'replace') {
       result = result.substring(0, p.from) + (p.value || "") + result.substring(p.to);
    } else if (p.op === 'insert') {
       result = result.substring(0, p.from) + (p.value || "") + result.substring(p.from);
    } else if (p.op === 'delete') {
       result = result.substring(0, p.from) + result.substring(p.to);
    }
  }

  return result;
}
