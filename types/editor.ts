export interface EditorContext {
  novel_id: string;
  chapter_id: string;
  chapter_no: number;
  language: string;
  content_markdown: string;
  selection: { start: number; end: number };
  cursor: number;
  dirty: boolean;
  memory_snapshot?: {
    bible: string;
    style_guide: string;
    characters: any[];
    timeline: any[];
    ledger: any[];
  };
}

export interface Patch {
  op: 'replace' | 'insert' | 'delete';
  from: number;
  to: number;
  value?: string;
}

export interface PatchResult {
  patches: Patch[];
  explain?: string[];
  preview?: {
    before_excerpt: string;
    after_excerpt: string;
  };
}
