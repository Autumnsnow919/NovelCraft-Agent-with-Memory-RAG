"use client"

import * as React from "react"
import { MemoryType } from "@/types/memory"
import { Textarea } from "@/components/ui/textarea"
import { CharacterEditor } from "./character-editor"
import { TimelineEditor } from "./timeline-editor"
import { LedgerEditor } from "./ledger-editor"
import { MarkdownEditor } from "./markdown-editor"
import { ScrollArea } from "@/components/ui/scroll-area"

interface MemoryEditorProps {
  type: MemoryType;
  content: string;
  onChange: (content: string) => void;
  disabled?: boolean;
}

export function MemoryEditor({ type, content, onChange, disabled }: MemoryEditorProps) {
  
  // Render based on type
  if (type === "characters") {
    return (
      <ScrollArea className="h-full">
         <CharacterEditor content={content} onChange={onChange} />
      </ScrollArea>
    );
  }

  if (type === "timeline") {
    return (
      <ScrollArea className="h-full">
         <TimelineEditor content={content} onChange={onChange} />
      </ScrollArea>
    );
  }

  if (type === "ledger") {
    return (
      <ScrollArea className="h-full">
         <LedgerEditor content={content} onChange={onChange} />
      </ScrollArea>
    );
  }

  // Fallback for Bible/Style (Markdown) - Now using Structured Editor
  return (
    <ScrollArea className="h-full">
       <MarkdownEditor 
          content={content} 
          onChange={onChange} 
          titlePlaceholder={type === 'bible' ? "Novel Bible" : "Style Guide"}
       />
    </ScrollArea>
  );
}
