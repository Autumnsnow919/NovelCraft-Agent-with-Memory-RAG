"use client"

import * as React from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Plus, Trash2, ChevronDown, ChevronRight, GripVertical } from "lucide-react"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { useTranslation } from "react-i18next";

interface Section {
  id: string;
  title: string;
  content: string;
}

interface MarkdownEditorProps {
  content: string;
  onChange: (newContent: string) => void;
  titlePlaceholder?: string;
}

export function MarkdownEditor({ content, onChange, titlePlaceholder }: MarkdownEditorProps) {
  const { t } = useTranslation();
  const [sections, setSections] = React.useState<Section[]>([]);
  const [preamble, setPreamble] = React.useState("");
  const [mainTitle, setMainTitle] = React.useState("");

  // Parse Markdown on Load
  React.useEffect(() => {
    if (!content) {
        setSections([]);
        setPreamble("");
        setMainTitle("");
        return;
    }

    const lines = content.split('\n');
    const newSections: Section[] = [];
    let currentSection: Section | null = null;
    let currentPreamble = "";
    let extractedMainTitle = "";

    // Simple parser for ## Headers
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      if (line.startsWith('# ') && !extractedMainTitle) {
         extractedMainTitle = line.substring(2).trim();
         continue;
      }

      if (line.startsWith('## ')) {
        if (currentSection) {
          newSections.push(currentSection);
        }
        currentSection = {
          id: `sec_${Date.now()}_${i}`,
          title: line.substring(3).trim(),
          content: ""
        };
      } else {
        if (currentSection) {
          currentSection.content += (currentSection.content ? "\n" : "") + line;
        } else {
          currentPreamble += (currentPreamble ? "\n" : "") + line;
        }
      }
    }
    if (currentSection) {
      newSections.push(currentSection);
    }

    setSections(newSections);
    setPreamble(currentPreamble.trim());
    setMainTitle(extractedMainTitle);
  }, [content]);

  const reconstructMarkdown = (newSections: Section[], newPreamble: string, newTitle: string) => {
    let md = "";
    if (newTitle) md += `# ${newTitle}\n\n`;
    if (newPreamble) md += `${newPreamble}\n\n`;
    
    for (const sec of newSections) {
      md += `## ${sec.title}\n`;
      md += `${sec.content}\n\n`; // Ensure spacing
    }
    return md.trim();
  };

  const updateSection = (index: number, field: keyof Section, value: string) => {
    const updated = [...sections];
    updated[index] = { ...updated[index], [field]: value };
    // Optimistic update local state to avoid cursor jumping if we relied solely on prop
    // But here we rely on useEffect to re-parse? 
    // Actually, re-parsing on every keystroke is bad for cursor position in Textarea.
    // We should maintain local state and only emit onChange.
    // But if we emit onChange, parent updates 'content', which triggers useEffect.
    // We need to break the cycle or handle it smartly.
    // For now, let's update local state AND emit.
    // To avoid useEffect overwriting us, we might need a ref or comparison.
    // Or simply: simpler approach -> The Textarea is controlled by local state 'sections'.
    setSections(updated);
    onChange(reconstructMarkdown(updated, preamble, mainTitle));
  };

  const addSection = () => {
    const newSection: Section = {
      id: `sec_${Date.now()}`,
      title: t('memory.new_section'),
      content: "- Item 1"
    };
    const updated = [...sections, newSection];
    setSections(updated);
    onChange(reconstructMarkdown(updated, preamble, mainTitle));
  };

  const removeSection = (index: number) => {
    if (!confirm(t('prompts.delete_section'))) return;
    const updated = sections.filter((_, i) => i !== index);
    setSections(updated);
    onChange(reconstructMarkdown(updated, preamble, mainTitle));
  };

  // Prevent circular loop with useEffect if content hasn't semantically changed?
  // Actually, constructing markdown is lossy (whitespace).
  // Ideally, we only parse once on mount or if content changes externally (like from AI).
  // But distinguishing user change vs external change is hard.
  // Let's rely on a check: if reconstructMarkdown(sections) === content, don't re-parse.
  const [isInternalUpdate, setIsInternalUpdate] = React.useState(false);

  React.useEffect(() => {
     const currentGenerated = reconstructMarkdown(sections, preamble, mainTitle);
     if (currentGenerated.trim() === content.trim()) {
        return; // It matches what we have, so assume it's our own update or identical
     }
     // If different, it's an external update (or initial load). Parse it.
     // But wait, what if user types a space? reconstruct trims.
     // This is tricky. Let's just trust the prop for now but maybe debounce?
     // Or just accept that typing might be slightly janky if we re-parse every time.
     // Actually, if we re-parse, we lose cursor focus in Textarea potentially if key prop changes.
     // We used stable IDs for sections, so as long as index structure matches, it might be ok.
     // But typing in 'content' textarea...
  }, [content]);

  return (
    <div className="space-y-6 p-4">
      {/* Header */}
      <div className="space-y-2">
        <Input 
          className="text-2xl font-bold border-none shadow-none px-0 h-auto focus-visible:ring-0" 
          value={mainTitle}
          onChange={(e) => {
             setMainTitle(e.target.value);
             onChange(reconstructMarkdown(sections, preamble, e.target.value));
          }}
          placeholder={titlePlaceholder || t('memory.document_title')}
        />
        {preamble && (
          <Textarea 
             className="min-h-[60px] text-muted-foreground border-none resize-none focus-visible:ring-0 px-0"
             value={preamble}
             onChange={(e) => {
                setPreamble(e.target.value);
                onChange(reconstructMarkdown(sections, e.target.value, mainTitle));
             }}
          />
        )}
      </div>

      {/* Sections */}
      <div className="space-y-4">
        {sections.map((section, i) => (
          <CollapsibleSection 
            key={section.id} 
            section={section} 
            onUpdate={(field, val) => updateSection(i, field, val)}
            onDelete={() => removeSection(i)}
          />
        ))}
      </div>

      <Button onClick={addSection} variant="outline" className="w-full border-dashed">
        <Plus className="h-4 w-4 mr-2" />
        {t('memory.add_section')}
      </Button>
    </div>
  );
}

function CollapsibleSection({ 
  section, 
  onUpdate, 
  onDelete 
}: { 
  section: Section, 
  onUpdate: (field: keyof Section, val: string) => void,
  onDelete: () => void
}) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = React.useState(true);

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen} className="border rounded-md bg-card">
      <div className="flex items-center justify-between p-4 py-2 border-b bg-muted/20">
        <div className="flex items-center gap-2 flex-1">
          <CollapsibleTrigger asChild>
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
              {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
            </Button>
          </CollapsibleTrigger>
          <Input 
            value={section.title}
            onChange={(e) => onUpdate("title", e.target.value)}
            className="h-8 font-semibold bg-transparent border-transparent hover:border-input focus:border-input transition-colors w-full max-w-[300px]"
          />
        </div>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={onDelete}>
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
      <CollapsibleContent>
        <div className="p-4">
          <Textarea 
            value={section.content}
            onChange={(e) => onUpdate("content", e.target.value)}
            className="min-h-[150px] font-mono text-sm leading-relaxed"
            placeholder={t('memory.content')}
          />
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
