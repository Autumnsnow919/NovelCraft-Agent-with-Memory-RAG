"use client"

import * as React from "react"
import {
  ResizableHandle,
  ResizablePanel,
  ResizablePanelGroup,
} from "@/components/ui/resizable"
import { ScrollArea } from "@/components/ui/scroll-area"
import { Separator } from "@/components/ui/separator"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { BookOpen, Box, Feather, FileText, History, Layout, MessageSquare, Save, Settings, Sparkles, Users, Send, Zap, Loader2, ChevronDown, ArrowDown, X, Play, Trash2 } from "lucide-react"
import { SettingsDialog } from "@/components/settings/settings-dialog"
import { RunCard } from "@/components/agent/run-card"
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { EditorContext, PatchResult } from "@/types/editor"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { toast } from "sonner"

import { useTranslation } from "react-i18next";
import "@/lib/i18n";
import { applyPatches } from "@/lib/editor/applyPatches";

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
  skill?: string;
  isStreaming?: boolean;
  patches?: PatchResult;
  data?: any;
  router?: {
    rationale?: string;
    confidence?: string;
  };
}

type SkillMeta = {
  name: string;
  description: string;
  inputs?: Record<string, any>;
  outputs?: Record<string, any>;
};

type ChapterMeta = {
  id: string;
  chapterNo: number;
  title: string;
  updatedAt?: string;
};

type NovelMeta = {
  id: string;
  title: string;
  idea?: string | null;
  chapters: ChapterMeta[];
  updatedAt?: string;
};

import { getCaretCoordinates } from "@/lib/editor/textarea-utils";
import { MemoryEditor } from "@/components/memory/memory-editor"
import { ChatSidebar } from "@/components/chat/chat-sidebar";
import { PreviewComposer } from "@/components/agent/preview-composer";
import { DiffViewer } from "@/components/editor/diff-viewer";

export function NovelLayout() {
  const { t, i18n } = useTranslation();
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    { role: 'assistant', content: t('messages.welcome') }
  ]);
  const [activeSessionId, setActiveSessionId] = React.useState<string | null>(null);
  const [refreshSessionsKey, setRefreshSessionsKey] = React.useState(0);
  const [showHistory, setShowHistory] = React.useState(true);

  const [input, setInput] = React.useState('');
  const [loading, setLoading] = React.useState(false);
  const [showSlash, setShowSlash] = React.useState(false);
  const chatViewportRef = React.useRef<HTMLDivElement>(null);
  const [followOutput, setFollowOutput] = React.useState(true);
  const [skills, setSkills] = React.useState<SkillMeta[]>([]);
  const [activeSkill, setActiveSkill] = React.useState<SkillMeta | null>(null);
  const [skillArgs, setSkillArgs] = React.useState<Record<string, any>>({});
  const [novels, setNovels] = React.useState<NovelMeta[]>([]);
  const [activeNovelId, setActiveNovelId] = React.useState<string | null>(null);
  const [activeNovelTitle, setActiveNovelTitle] = React.useState<string>("Untitled");
  const [chapters, setChapters] = React.useState<ChapterMeta[]>([]);
  const [activeChapterNo, setActiveChapterNo] = React.useState<number>(1);
  const [activeChapterId, setActiveChapterId] = React.useState<string | null>(null);
  const [activeChapterTitle, setActiveChapterTitle] = React.useState<string>("Chapter 1");
  const [writingSettings, setWritingSettings] = React.useState({ autoSaveEnabled: true, intervalMs: 30000, debounceMs: 1500 });
  const [activeMemoryType, setActiveMemoryType] = React.useState<"bible" | "style" | "characters" | "timeline" | "ledger">("bible");
  const [memoryContent, setMemoryContent] = React.useState<string>("");
  const [memoryDirty, setMemoryDirty] = React.useState(false);
  const [memoryLoading, setMemoryLoading] = React.useState(false);

  // Editor State
  const [content, setContent] = React.useState("");
  const [selection, setSelection] = React.useState({ start: 0, end: 0 });
  const [dirty, setDirty] = React.useState(false);
  const [toolbarPos, setToolbarPos] = React.useState<{ top: number, left: number } | null>(null);
  
  // Attachments State
  type Attachment = {
    id: string;
    type: 'text';
    content: string;
    title: string;
  };
  const [attachments, setAttachments] = React.useState<Attachment[]>([]);

  // Preview State for Agent Generations (Cursor-like)
  const [previewState, setPreviewState] = React.useState<{
    title: string;
    content: string;
    originalChapterId?: string | null; // To restore if rejected
    originalContent?: string;
    originalChapterNo?: number;
    originalChapterTitle?: string;
    status: 'pending' | 'accepted' | 'rejected';
    diffMode?: boolean;
  } | null>(null);

  interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
    skill?: string;
    isStreaming?: boolean;
    patches?: PatchResult;
    data?: any;
    router?: {
      rationale?: string;
      confidence?: string;
    };
    attachments?: Attachment[];
  }

  const [isClient, setIsClient] = React.useState(false);

  React.useEffect(() => {
    setIsClient(true);
  }, []);

  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const language = i18n.language?.startsWith("zh") ? "zh-CN" : "en";

  React.useEffect(() => {
    fetch("/api/skills")
      .then((r) => r.json())
      .then((data) => setSkills(data.skills || []))
      .catch(() => setSkills([]));
  }, []);

  React.useEffect(() => {
    const init = async () => {
      try {
        fetch("/api/settings/app")
          .then((r) => r.json())
          .then((s) => setWritingSettings({
            autoSaveEnabled: !!s?.writing?.autoSaveEnabled,
            intervalMs: Number(s?.writing?.intervalMs ?? 30000),
            debounceMs: Number(s?.writing?.debounceMs ?? 1500),
          }))
          .catch(() => {});
        const res = await fetch("/api/novels");
        const data = await res.json();
        let list: NovelMeta[] = data.novels || [];
        if (!list.length) {
          const created = await fetch("/api/novels", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title: "Untitled" }),
          });
          const createdData = await created.json();
          list = createdData?.novel ? [createdData.novel] : [];
        }
        setNovels(list);
        if (list[0]) {
          setActiveNovelId(list[0].id);
          setActiveNovelTitle(list[0].title);
          setChapters(list[0].chapters || []);
          const first = (list[0].chapters || [])[0];
          if (first) {
            setActiveChapterNo(first.chapterNo);
            setActiveChapterId(first.id);
            setActiveChapterTitle(first.title);
            await loadChapter(list[0].id, first.chapterNo, first.id, first.title);
          }
        }
      } catch (e: any) {
        console.error(e);
      }
    };
    init();
  }, []);

  // Load Session Messages
  React.useEffect(() => {
    if (!activeSessionId) {
        setMessages([{ role: 'assistant', content: t('messages.welcome') }]);
        return;
    }
    setLoading(true);
    fetch(`/api/chats/${activeSessionId}`)
      .then(r => r.json())
      .then(data => {
          if (data.messages) {
             setMessages(data.messages.map((m: any) => ({
                 role: m.role as 'user' | 'assistant',
                 content: m.content
             })));
          }
      })
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [activeSessionId]);

  const parseCommand = (text: string): { skillName?: string, args: Record<string, any> } => {
    if (!text.startsWith('/')) return { args: {} };
    
    const parts = text.trim().split(/\s+/);
    const skillName = parts[0].substring(1);
    const args: Record<string, any> = {};
    
    // Simple regex parsing for key="value"
    const argsString = text.substring(parts[0].length).trim();
    const regex = /(\w+)="([^"]*)"/g;
    let match;
    while ((match = regex.exec(argsString)) !== null) {
      args[match[1]] = match[2];
    }
    
    return { skillName, args };
  };

  const loadChapter = async (novelId: string, chapterNo: number, chapterId?: string | null, chapterTitle?: string) => {
    const res = await fetch(`/api/novels/${novelId}/chapters/${chapterNo}`);
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    setContent(data.content ?? "");
    setDirty(false);
    setSelection({ start: 0, end: 0 });
    setActiveChapterNo(chapterNo);
    if (chapterId !== undefined) setActiveChapterId(chapterId);
    if (chapterTitle !== undefined) setActiveChapterTitle(chapterTitle);
  };

  const loadMemory = async (type: "bible" | "style" | "characters" | "timeline" | "ledger") => {
    if (!activeNovelId) return;
    setMemoryLoading(true);
    try {
      const res = await fetch(`/api/novels/${activeNovelId}/memory/${type}`);
      if (!res.ok) throw new Error(await res.text());
      const data = await res.json();
      setMemoryContent(data.content ?? "");
      setMemoryDirty(false);
    } finally {
      setMemoryLoading(false);
    }
  };

  const saveMemory = async () => {
    if (!activeNovelId) return;
    setMemoryLoading(true);
    try {
      const res = await fetch(`/api/novels/${activeNovelId}/memory/${activeMemoryType}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content: memoryContent }),
      });
      if (!res.ok) throw new Error(await res.text());
      setMemoryDirty(false);
      toast.success(t('messages.memory_saved'));
    } catch (e: any) {
      console.error(e);
      toast.error(t('messages.memory_save_failed'));
    } finally {
      setMemoryLoading(false);
    }
  };

  const rollbackMemory = async () => {
    if (!activeNovelId) return;
    if (!confirm(t('prompts.rollback_confirm', { type: activeMemoryType }))) return;
    setMemoryLoading(true);
    try {
      const res = await fetch(`/api/novels/${activeNovelId}/memory/rollback`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type: activeMemoryType }),
      });
      if (!res.ok) throw new Error(await res.text());
      await loadMemory(activeMemoryType);
      toast.success(t('messages.rolled_back'));
    } catch (e: any) {
      console.error(e);
      toast.error(t('messages.rollback_failed'));
    } finally {
      setMemoryLoading(false);
    }
  };

  const refreshNovels = async () => {
    const res = await fetch("/api/novels");
    const data = await res.json();
    setNovels(data.novels || []);
  };

  const switchNovel = async (novelId: string) => {
    if (dirty && !confirm(t('prompts.unsaved_changes'))) return;
    const res = await fetch(`/api/novels/${novelId}`);
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    const novel: NovelMeta = data.novel;
    setActiveNovelId(novel.id);
    setActiveNovelTitle(novel.title);
    setChapters(novel.chapters || []);
    const first = (novel.chapters || [])[0];
    if (first) {
      await loadChapter(novel.id, first.chapterNo, first.id, first.title);
    } else {
      setContent("");
      setDirty(false);
    }
  };

  const createNovel = async () => {
    const title = prompt(t('prompts.novel_title')) || "";
    const res = await fetch("/api/novels", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    const novel: NovelMeta = data.novel;
    await refreshNovels();
    await switchNovel(novel.id);
  };

  const renameNovel = async () => {
    if (!activeNovelId) return;
    const title = prompt(t('prompts.new_title'), activeNovelTitle) ?? "";
    const res = await fetch(`/api/novels/${activeNovelId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    setActiveNovelTitle(data.novel.title);
    await refreshNovels();
  };

  const deleteNovel = async () => {
    if (!activeNovelId) return;
    if (!confirm(t('prompts.delete_novel', { title: activeNovelTitle }))) return;
    const res = await fetch(`/api/novels/${activeNovelId}`, { method: "DELETE" });
    if (!res.ok) throw new Error(await res.text());
    await refreshNovels();
    const next = novels.find((n) => n.id !== activeNovelId) || (await (await fetch("/api/novels")).json()).novels?.[0];
    if (next?.id) await switchNovel(next.id);
  };

  const forkNovel = async () => {
    if (!activeNovelId) return;
    const title = prompt(t('prompts.copy_title'), `${activeNovelTitle} (Copy)`) || "";
    const res = await fetch(`/api/novels/${activeNovelId}/fork`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    await refreshNovels();
    await switchNovel(data.novel.id);
  };

  const [viewMode, setViewMode] = React.useState<"chapter" | "memory">("chapter");

  React.useEffect(() => {
    if (!activeNovelId) return;
    loadMemory(activeMemoryType);
  }, [activeNovelId, activeMemoryType]);

  const createChapter = async () => {
    if (!activeNovelId) return;
    const title = prompt(t('prompts.chapter_title')) || "";
    const res = await fetch(`/api/novels/${activeNovelId}/chapters`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    });
    if (!res.ok) throw new Error(await res.text());
    const data = await res.json();
    const next: ChapterMeta = data.chapter;
    const updated = [...chapters, next].sort((a, b) => a.chapterNo - b.chapterNo);
    setChapters(updated);
    await loadChapter(activeNovelId, next.chapterNo, next.id, next.title);
  };

  const selectChapter = async (chapter: ChapterMeta) => {
    if (!activeNovelId) return;
    if (dirty && chapter.chapterNo !== activeChapterNo && !confirm(t('prompts.unsaved_changes_chapter'))) return;
    setViewMode("chapter");
    await loadChapter(activeNovelId, chapter.chapterNo, chapter.id, chapter.title);
  };

  const deleteChapter = async (chapter: ChapterMeta, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!activeNovelId) return;
    if (!confirm(t('prompts.delete_chapter', { number: chapter.chapterNo, title: chapter.title }))) return;

    try {
      const res = await fetch(`/api/novels/${activeNovelId}/chapters/${chapter.chapterNo}`, {
        method: "DELETE"
      });
      if (!res.ok) throw new Error(await res.text());
      
      const newChapters = chapters.filter(c => c.id !== chapter.id);
      setChapters(newChapters);
      
      // If deleted active chapter, switch to another
      if (chapter.chapterNo === activeChapterNo) {
        if (newChapters.length > 0) {
           selectChapter(newChapters[0]);
        } else {
           setContent("");
           setActiveChapterNo(0);
           setActiveChapterTitle(t('common.no_chapters'));
        }
      }
      toast.success(t('messages.chapter_deleted'));
    } catch (e: any) {
      console.error(e);
      toast.error(t('messages.failed_delete_chapter'));
    }
  };

  // Handle Text Selection
  const handleSelect = (e: React.SyntheticEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    const start = target.selectionStart;
    const end = target.selectionEnd;
    
    setSelection({ start, end });
    
    if (start !== end) {
       // Calculate position for toolbar
       // We use getCaretCoordinates for the 'end' of selection
       const coords = getCaretCoordinates(target, end);
       
       // Adjust for scrollTop if needed? getCaretCoordinates usually returns relative to element top-left
       // But textarea inside ScrollArea might scroll.
       // However, the coordinates are relative to the text flow. 
       // If Textarea has fixed height and scrolls, we need to subtract scrollTop.
       // But here Textarea seems to grow (min-h-500). ScrollArea handles scroll.
       // So Textarea top-left is effectively moving up if ScrollArea scrolls.
       // Wait, if ScrollArea scrolls, the Textarea moves up relative to viewport.
       // But the Toolbar is absolute INSIDE the ScrollArea relative container?
       // The ScrollArea content div is relative?
       // Let's check ScrollArea implementation or assume we put toolbar inside the same scroll container.
       // The existing code puts the toolbar inside ScrollArea.
       // So we just need coords relative to Textarea top-left.
       setToolbarPos({ top: coords.top, left: coords.left });
    } else {
       setToolbarPos(null);
    }
  };

  const adjustTextareaHeight = () => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    }
  };

  React.useEffect(() => {
    adjustTextareaHeight();
  }, [content]);

  const handleEditorChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setContent(e.target.value);
    setDirty(true);
    adjustTextareaHeight();
  };

  const sendMessage = async (text: string = input, options?: { skillArgs?: Record<string, any> }) => {
    let finalMessage = text;
    let currentAttachments: Attachment[] = [];
    
    // 1. If sending from Input (Enter/Click Send), use current attachments
    if (text === input) {
       currentAttachments = [...attachments];
    } 
    // 2. If sending via "Polish/Continue" buttons, construct attachment from 'text' arg if present
    else if (options?.skillArgs?.text || options?.skillArgs?.current_context) {
       const selectedText = options?.skillArgs?.text || options?.skillArgs?.current_context;
       if (selectedText) {
         currentAttachments = [{
            id: Date.now().toString(),
            type: 'text',
            content: selectedText,
            title: selectedText.length > 20 ? `"${selectedText.substring(0, 20)}..."` : `"${selectedText}"`
         }];
       }
    }

    if (!finalMessage.trim() && currentAttachments.length === 0) return;

    // Append attachments to message text for LLM context (hidden from UI if we render attachments separately)
    // But for the Agent to "see" it, we still append it to the prompt body sent to backend.
    // However, for the UI chat history, we want to show the attachment card.
    
    // Note: The backend expects 'message' string. If we rely on skill_args for text, we don't need to append.
    // But 'Add to Chat' usually implies appending to prompt.
    // Let's stick to: Input attachments are appended to prompt. Skill button attachments are passed as args.
    
    if (text === input && attachments.length > 0) {
       const attachmentText = attachments.map(a => `\n> ${a.content}`).join('\n');
       finalMessage = `${finalMessage}\n\n${attachmentText}`;
    }

    const userMsg = finalMessage; // This is what is sent to backend
    
    // For UI display, we use the original 'text' + 'attachments'
    const uiMsg = text === input ? input : text; // Don't show appended text in UI bubble if possible? 
    // Actually, if we append to userMsg, the Agent sees it. 
    // The user wants to SEE the attachment card in history.
    
    setInput('');
    setAttachments([]);
    setShowSlash(false);
    
    setMessages(prev => [...prev, { 
      role: 'user', 
      content: uiMsg, // Display the short command or input
      attachments: currentAttachments // Store attachments for rendering
    }]);
    setLoading(true);

    // Build Context
    if (!activeNovelId || !activeChapterId) {
      setLoading(false);
      setMessages(prev => [...prev, { role: 'assistant', content: t('messages.error_no_active') }]);
      return;
    }

    // Ensure Session
    let currentSessionId = activeSessionId;
    if (!currentSessionId && activeNovelId) {
        const title = userMsg.length > 30 ? userMsg.substring(0, 30) + "..." : userMsg;
        try {
            const res = await fetch("/api/chats", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ novelId: activeNovelId, title })
            });
            if (res.ok) {
                const sess = await res.json();
                currentSessionId = sess.id;
                setActiveSessionId(sess.id);
                setRefreshSessionsKey(prev => prev + 1);
            }
        } catch (e) {
            console.error("Failed to create session", e);
        }
    }

    // Parse command args if present
    let finalArgs = options?.skillArgs || {};
    if (userMsg.startsWith('/')) {
      const { args } = parseCommand(userMsg);
      finalArgs = { ...finalArgs, ...args };
    }

    const context: EditorContext = {
      novel_id: activeNovelId,
      chapter_id: activeChapterId,
      chapter_no: activeChapterNo,
      language,
      content_markdown: content,
      selection,
      cursor: selection.end,
      dirty
    };

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          message: userMsg,
          editor_context: context,
          skill_args: finalArgs,
          sessionId: currentSessionId,
          messages: messages.map(m => ({ role: m.role, content: m.content }))
        })
      });

      if (!res.ok) throw new Error(res.statusText);
      
      const skillName = res.headers.get('X-Skill-Name') || undefined;
      const rationaleEncoded = res.headers.get('X-Router-Rationale');
      let rationale: string | undefined;
      if (rationaleEncoded) {
        try {
          // Properly decode UTF-8 from Base64
          const binary = atob(rationaleEncoded);
          const bytes = new Uint8Array(binary.length);
          for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
          }
          rationale = new TextDecoder().decode(bytes);
        } catch (e) {
          console.error("Failed to decode rationale header", e);
          rationale = "Decoding error";
        }
      }
      const confidence = res.headers.get('X-Router-Confidence') || undefined;
      
      setMessages(prev => [...prev, { 
        role: 'assistant', 
        content: '',
        skill: skillName,
        router: { rationale, confidence },
        isStreaming: true
      }]);

      const reader = res.body?.getReader();
      const decoder = new TextDecoder();
      let done = false;
      let text = '';
      let buffer = '';

      while (!done) {
        const { value, done: doneReading } = await reader!.read();
        done = doneReading;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          buffer += chunk;
          text += chunk;
          
          setMessages(prev => {
            const newArr = [...prev];
            const lastMsg = newArr[newArr.length - 1];
            if (lastMsg.role === 'assistant') {
              lastMsg.content = text;
            }
            return newArr;
          });
        }
      }
      
      // Try to parse patches or structured data (JSON) from the response
      let patches: PatchResult | undefined;
      let parsedData: any | undefined;
      
      try {
        const trimmed = text.trim();
        let jsonStr = "";
        
        // 1. Try extracting from markdown code block
        const jsonMatch = text.match(/```json\n([\s\S]*?)\n```/);
        if (jsonMatch) {
          jsonStr = jsonMatch[1];
        } else if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
          // 2. Try raw JSON object
          jsonStr = trimmed;
        } else if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
           // 3. Try raw JSON array
           jsonStr = trimmed;
        }

        if (jsonStr) {
          const json = JSON.parse(jsonStr);
          
          // Normalize Data for RunCard
          // If it has 'options' (Polish) or 'routes' (Continue), treat as data array
          if (Array.isArray(json)) {
             parsedData = json;
          } else if (json.options && Array.isArray(json.options)) {
             parsedData = json.options;
          } else if (json.routes && Array.isArray(json.routes)) {
             parsedData = json.routes;
          } else {
             parsedData = json;
          }

          // Check for patches
          if (json.patches) {
             patches = json;
          }
        }
      } catch (e) {
        // console.error("JSON parse failed", e);
      }

      setMessages(prev => {
        const newArr = [...prev];
        const lastMsg = newArr[newArr.length - 1];
        if (lastMsg.role === 'assistant') {
          lastMsg.isStreaming = false;
          if (parsedData) {
             lastMsg.data = parsedData;
          }
          if (patches) {
             lastMsg.patches = patches;
          }
        }
        return newArr;
      });

      // Refresh chapters if tool created one
      // We check if the text contains a confirmation of create_chapter or if parsedData implies it?
      // A simple heuristic: if the assistant mentions "Created Chapter", refresh.
      // Or better: the backend could send a header or we just refresh every time an agent turn finishes.
      // Refreshing is cheap enough for now.
      refreshNovels().catch(() => {});
      
      // If active novel, re-fetch active novel data to get new chapters list
      if (activeNovelId) {
          fetch(`/api/novels/${activeNovelId}`)
            .then(r => r.json())
            .then(data => {
                const novel: NovelMeta = data.novel;
                setChapters(novel.chapters || []);
                // Optionally switch to new chapter if user asked for it?
                // For now, just updating the list is enough so user sees it.
            })
            .catch(() => {});
      }

    } catch (err) {
      console.error(err);
      setMessages(prev => [...prev, { role: 'assistant', content: t('messages.error_generic') }]);
    } finally {
      setLoading(false);
    }
  };

  const scrollToBottom = React.useCallback(() => {
    const el = chatViewportRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, []);

  React.useEffect(() => {
    if (followOutput) {
      requestAnimationFrame(scrollToBottom);
    }
  }, [messages, followOutput, scrollToBottom]);

  const handleChatScroll = () => {
    const el = chatViewportRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const atBottom = distanceFromBottom < 80;
    setFollowOutput(atBottom);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setInput(val);
    const isCommandMode = val.startsWith('/') && !val.includes(' ');
    setShowSlash(isCommandMode);
  };

  const handleSlashSelect = (skillName: string) => {
    setInput(`/${skillName} `);
    setShowSlash(false);
    const textarea = document.querySelector('textarea[name="chat-input"]') as HTMLTextAreaElement;
    textarea?.focus();
  };

  const handleApplyPatches = (patches: PatchResult) => {
    setContent(applyPatches(content, patches.patches));
    setDirty(true);
  };

  const handlePreviewChapter = (title: string, newContent: string) => {
    // 1. Save current state if we are navigating away (optional, but good practice)
    // Actually, we just overlay the editor.
    // If we are "jumping" to a new chapter, we might want to pretend we are there.
    
    // Store original state to restore if rejected
    // If we were already in a preview, update it
    setPreviewState(prev => ({
      title,
      content: newContent,
      originalChapterId: prev?.originalChapterId ?? activeChapterId,
      originalContent: prev?.originalContent ?? content,
      originalChapterNo: prev?.originalChapterNo ?? activeChapterNo,
      originalChapterTitle: prev?.originalChapterTitle ?? activeChapterTitle,
      status: 'pending'
    }));
    
    // Switch Editor View
    setActiveChapterTitle(title);
    
    // If this is a new chapter (not matching current title/id), simulate new chapter
    // We assume it's a new chapter if previewState was null (first time) and title is different?
    // Or we just always simulate new chapter UI for preview?
    // To solve user complaint about "overwriting", we should clear the active ID so it looks like a new draft.
    setActiveChapterId(null);
    setActiveChapterNo(chapters.length + 1); // Mock next chapter number
    
    // IMPORTANT: When creating a NEW chapter, we don't want to see old content in Diff.
    // We want to see "Empty -> New Content".
    // But if we are polishing existing chapter, we want "Old -> New".
    // How to distinguish? 
    // Usually 'preview_chapter' tool is used for NEW chapters.
    // If user asked to 'polish' existing text, the Agent usually uses 'patch' tool or returns text directly.
    // But if Agent used 'preview_chapter' for a polish task (mistake?), it would look like full replacement.
    // Assuming 'preview_chapter' is mostly for new chapters:
    // We should visually CLEAR the editor content before showing diff?
    // But wait, if we are in Diff Mode, we need 'oldText'.
    // If it's a new chapter, oldText should be empty string!
    // But we captured 'content' as 'originalContent'.
    // We need to decide if we should use 'content' as oldText or '' as oldText.
    
    // Heuristic: If title is different from activeChapterTitle, assume new chapter -> oldText = ""
    // If title is same, assume edit -> oldText = content
    
    // Wait, we already updated activeChapterTitle above. We need to check against the captured original.
    // Let's rely on the previewState initialization logic below to determine this.
    
    if (!previewState) {
        // First time entering preview
        const isNewChapter = title !== activeChapterTitle;
        
        setPreviewState({
            title,
            content: newContent,
            originalChapterId: activeChapterId,
            originalContent: isNewChapter ? "" : content, // KEY FIX: If new chapter, original is empty!
            originalChapterNo: activeChapterNo,
            originalChapterTitle: activeChapterTitle,
            status: 'pending'
        });
        
        // If it is a new chapter, we should clear the editor content immediately so it doesn't look like we are editing the old one
        // But we want to show the new content.
        // And if we show diff, we compare originalContent ("") vs newContent. Perfect.
    } else {
        // Updating preview (e.g. streaming or refinement)
        setPreviewState(prev => prev ? ({ ...prev, title, content: newContent }) : null);
    }
    
    // Update Editor Content immediately
    setContent(newContent);
    setDirty(true); 
  };

  const acceptPreview = async () => {
     if (!previewState) return;
     // Create the chapter
     await handleApplyChapter(previewState.title, content); // Use 'content' in case user edited it
     
     // IMPORTANT: After creating, we need to ensure the UI reflects the new state correctly.
     // handleApplyChapter updates 'chapters' list and calls 'loadChapter'.
     // But we are in a weird state where activeChapterId was null during preview.
     // handleApplyChapter should have set the activeChapterId to the new one.
     // We just need to clear previewState.
     setPreviewState(null);
  };

  const rejectPreview = () => {
     if (!previewState) return;
     // Restore
     if (previewState.originalChapterId) {
         // Restore full state
         setActiveChapterId(previewState.originalChapterId);
         if (previewState.originalChapterNo) setActiveChapterNo(previewState.originalChapterNo);
         if (previewState.originalChapterTitle) setActiveChapterTitle(previewState.originalChapterTitle);
         
         // If we are on the same chapter as original, restore content.
         // Actually, since we switched away (activeChapterId=null), we must restore everything.
         setContent(previewState.originalContent || "");
         
         // Reload from server to be safe?
         // loadChapter(activeNovelId!, previewState.originalChapterNo!, previewState.originalChapterId, previewState.originalChapterTitle);
     } else {
         // If no original chapter (maybe we were already on a new empty chapter?), just clear
         setContent(""); 
     }
     setPreviewState(null);
     toast.info(t('messages.preview_rejected'));
  };

  const handleApplyChapter = async (title: string, content: string) => {
    if (!activeNovelId) return;
    try {
        // Trigger create chapter manually
        const res = await fetch(`/api/novels/${activeNovelId}/chapters`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ title, content })
        });
        if (!res.ok) throw new Error(await res.text());
        const data = await res.json();
        
        // Update local state
        const next: ChapterMeta = data.chapter;
        const updated = [...chapters, next].sort((a, b) => a.chapterNo - b.chapterNo);
        setChapters(updated);
        
        // Wait for state update before loading
        // Actually we can just load directly.
        await loadChapter(activeNovelId, next.chapterNo, next.id, next.title);
        
        toast.success(t('messages.chapter_created', { title }));
        
        // Add system message
        setMessages(prev => [...prev, { role: 'assistant', content: t('messages.system_created_chapter', { title }) }]);
    } catch (e: any) {
        console.error(e);
        toast.error("Failed to create chapter"); // This one I missed in my manual scan above, will add to generic or leave as english if not critical, but let's fix it.
    }
  };

  const [saveState, setSaveState] = React.useState<"idle" | "saving" | "saved" | "failed">("idle");
  const saving = saveState === "saving";
  const [saveError, setSaveError] = React.useState<string | null>(null);
  const lastAutoSaveAtRef = React.useRef<number>(0);

  const handleSave = async (saveKind: "manual" | "autosave" = "manual") => {
    if (viewMode === "memory") {
      await saveMemory();
      return;
    }
    if (!dirty) return;
    if (!activeNovelId) return;
    setSaveState("saving");
    setSaveError(null);
    try {
      const res = await fetch(`/api/novels/${activeNovelId}/chapters/${activeChapterNo}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, title: activeChapterTitle, saveKind, language })
      });
      
      if (!res.ok) throw new Error(res.statusText);
      const data = await res.json();
      
      // Create Checkpoint after Save
      if (saveKind === "manual") {
        await fetch(`/api/novels/${activeNovelId}/checkpoints`, {
           method: 'POST',
           headers: { 'Content-Type': 'application/json' },
           body: JSON.stringify({ message: `Manual Save: Chapter ${activeChapterNo}` })
        });
      }
      
      // Update local chapters list with new title
      setChapters(prev => prev.map(c => 
        c.chapterNo === activeChapterNo 
          ? { ...c, title: activeChapterTitle } 
          : c
      ));

      setDirty(false);
      setSaveState("saved");
      if (saveKind === "manual") toast.success(t('common.saved'));
      if (saveKind === "autosave") lastAutoSaveAtRef.current = Date.now();
      
      // Trigger Memory Update on Save (Configurable)
      if (data.shouldTriggerMemory && saveKind === "manual") {
        toast.promise(
            fetch(`/api/novels/${activeNovelId}/memory/auto-update`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ 
                    chapterNo: activeChapterNo, 
                    content,
                    language 
                })
            }).then(r => {
                if (!r.ok) throw new Error("Update failed");
                return r.json();
            }),
            {
                loading: t('messages.updating_memory'),
                success: (d) => {
                    // Reload memory to UI
                    loadMemory(activeMemoryType);
                    return t('messages.memory_updated');
                },
                error: t('messages.memory_update_failed')
            }
        );
      }

      setTimeout(() => setSaveState("idle"), 1500);
    } catch (e: any) {
      console.error(e);
      setSaveState("failed");
      setSaveError(e.message || "Failed");
      toast.error(t('messages.failed_save'));
    } finally {
    }
  };

  const handleExport = () => {
    const title = (activeChapterTitle || `chapter-${activeChapterNo}`).replace(/[\\/:*?\"<>|]+/g, "_");
    const fileName = `${title}.md`;
    const blob = new Blob([content], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Autosave Logic
  React.useEffect(() => {
    if (!writingSettings.autoSaveEnabled || !dirty || saving) return;
    const debounceTimer = setTimeout(() => {
      const now = Date.now();
      if (now - lastAutoSaveAtRef.current < writingSettings.intervalMs) return;
      handleSave("autosave");
    }, writingSettings.debounceMs);
    return () => clearTimeout(debounceTimer);
  }, [content, dirty, saving, writingSettings.autoSaveEnabled, writingSettings.debounceMs, writingSettings.intervalMs]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    // Autocomplete navigation could be added here if Command component doesn't handle it
    if (e.key === 'Enter' && !e.shiftKey) {
      if (showSlash) {
        // Allow Command component to handle selection if needed
        // But since we want Enter to send if no selection made, we might need logic.
        // For now, let's just send message on Enter, assuming user selected with Click if they wanted.
        // Or if Command captures Enter, this event might not bubble or we can check e.defaultPrevented.
      }
      e.preventDefault();
      sendMessage();
    }
    if (e.key === "Escape") {
      setShowSlash(false);
    }
  };

  if (!isClient) return null; // Prevent SSR mismatch
  
  return (
    <div className="h-screen flex flex-col bg-background">
      {/* Header */}
      <header className="flex h-14 items-center gap-4 border-b bg-muted/40 px-6">
        <div className="flex items-center gap-2 font-semibold">
          <BookOpen className="h-6 w-6" />
          <span>NovelCraft</span>
        </div>
        <Separator orientation="vertical" className="h-6" />
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">{t('common.current_project')}:</span>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="font-medium flex items-center gap-1">
                {activeNovelTitle}
                <ChevronDown className="h-3 w-3 opacity-50" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuLabel>Novels</DropdownMenuLabel>
              {novels.map((n) => (
                <DropdownMenuItem key={n.id} onSelect={() => switchNovel(n.id)}>
                  {n.title}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={createNovel}>{t('common.create_new')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={forkNovel}>{t('common.duplicate')}</DropdownMenuItem>
              <DropdownMenuItem onSelect={renameNovel}>{t('common.rename')}</DropdownMenuItem>
              <DropdownMenuItem variant="destructive" onSelect={deleteNovel}>{t('common.delete')}</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => handleSave("manual")}
            disabled={(!dirty && saveState !== "failed") || saving}
          >
            {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
            {saveState === "saving"
              ? t('common.saving')
              : saveState === "saved"
                ? t('common.saved')
                : saveState === "failed"
                  ? t('common.retry')
                  : t('common.save')}
          </Button>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!content}>
            <Box className="mr-2 h-4 w-4" />
            {t('common.export')}
          </Button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 overflow-hidden">
        <ResizablePanelGroup direction="horizontal">
          {/* Left Panel: Explorer & Memory */}
          <ResizablePanel defaultSize={20} minSize={15} maxSize={30}>
            <Tabs defaultValue="explorer" className="h-full flex flex-col">
              <div className="flex items-center px-4 py-2">
                <TabsList className="w-full">
                  <TabsTrigger value="explorer" className="flex-1">{t('common.explorer')}</TabsTrigger>
                  <TabsTrigger value="memory" className="flex-1">{t('common.memory')}</TabsTrigger>
                </TabsList>
              </div>
              <Separator />
              <ScrollArea className="flex-1">
                <TabsContent value="explorer" className="m-0 p-4">
                  <div className="space-y-4">
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-medium text-muted-foreground">{t('common.chapters')}</h3>
                        <Button variant="outline" size="sm" onClick={createChapter} disabled={!activeNovelId}>
                          {t('common.new')}
                        </Button>
                      </div>
                      <div className="space-y-1">
                        {chapters.map((c) => (
                          <div key={c.id} className="group relative flex items-center">
                            <Button
                              variant={c.chapterNo === activeChapterNo ? "secondary" : "ghost"}
                              size="sm"
                              className="w-full justify-start font-normal pr-8"
                              onClick={() => selectChapter(c)}
                            >
                              <FileText className="mr-2 h-4 w-4" />
                              {`Chapter ${c.chapterNo}: ${c.title}`}
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="absolute right-1 h-6 w-6 opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive"
                              onClick={(e) => deleteChapter(c, e)}
                              title={t('common.delete_chapter')}
                            >
                              <Trash2 className="h-3 w-3" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </TabsContent>
                <TabsContent value="memory" className="m-0 p-4">
                  <div className="space-y-3">
                    <div className="text-sm font-medium text-muted-foreground">{t('common.core_memory')}</div>
                    <div className="grid grid-cols-1 gap-2">
                      <Button
                        variant={viewMode === "memory" && activeMemoryType === "bible" ? "secondary" : "ghost"}
                        className="justify-start"
                        size="sm"
                        onClick={() => { setActiveMemoryType("bible"); setViewMode("memory"); }}
                      >
                        <BookOpen className="mr-2 h-4 w-4" />
                        {t('common.bible')}
                      </Button>
                      <Button
                        variant={viewMode === "memory" && activeMemoryType === "style" ? "secondary" : "ghost"}
                        className="justify-start"
                        size="sm"
                        onClick={() => { setActiveMemoryType("style"); setViewMode("memory"); }}
                      >
                        <Sparkles className="mr-2 h-4 w-4" />
                        {t('common.style')}
                      </Button>
                      <Button
                        variant={viewMode === "memory" && activeMemoryType === "characters" ? "secondary" : "ghost"}
                        className="justify-start"
                        size="sm"
                        onClick={() => { setActiveMemoryType("characters"); setViewMode("memory"); }}
                      >
                        <Users className="mr-2 h-4 w-4" />
                        {t('common.characters')}
                      </Button>
                      <Button
                        variant={viewMode === "memory" && activeMemoryType === "timeline" ? "secondary" : "ghost"}
                        className="justify-start"
                        size="sm"
                        onClick={() => { setActiveMemoryType("timeline"); setViewMode("memory"); }}
                      >
                        <History className="mr-2 h-4 w-4" />
                        {t('common.timeline')}
                      </Button>
                      <Button
                        variant={viewMode === "memory" && activeMemoryType === "ledger" ? "secondary" : "ghost"}
                        className="justify-start"
                        size="sm"
                        onClick={() => { setActiveMemoryType("ledger"); setViewMode("memory"); }}
                      >
                        <Layout className="mr-2 h-4 w-4" />
                        {t('common.ledger')}
                      </Button>
                    </div>
                  </div>
                </TabsContent>
              </ScrollArea>
            </Tabs>
          </ResizablePanel>

          <ResizableHandle />

          {/* Center Panel: Editor */}
          <ResizablePanel defaultSize={50} minSize={30}>
            {viewMode === "chapter" ? (
              <div className="relative h-full flex flex-col">
                <div className="p-6 pb-2">
                  <Input 
                    className="text-2xl font-bold border-none shadow-none px-0 focus-visible:ring-0" 
                    value={`${activeChapterTitle}`}
                    onChange={(e) => {
                      setActiveChapterTitle(e.target.value);
                      setDirty(true);
                    }}
                  />
                </div>
                <Separator className="my-2" />
                <div className="flex-1 p-6 pt-0 relative overflow-y-auto">
                  {previewState?.diffMode ? (
                     <DiffViewer 
                        oldText={previewState.originalContent || ""} 
                        newText={previewState.content} 
                     />
                  ) : (
                  <Textarea 
                    ref={textareaRef}
                    className="min-h-[500px] border-none shadow-none resize-none focus-visible:ring-0 text-lg leading-relaxed p-0 overflow-hidden"
                    placeholder="Start writing..."
                    value={content}
                    onChange={handleEditorChange}
                    onSelect={handleSelect}
                  />
                  )}
                  {selection.start !== selection.end && toolbarPos && !previewState?.diffMode && (
                    <div 
                      className="absolute z-50 bg-background border shadow-lg rounded-md p-1 flex gap-1 animate-in fade-in zoom-in-95 duration-100"
                      style={{ 
                        top: toolbarPos.top - 45, // Position above the cursor
                        left: Math.min(Math.max(toolbarPos.left - 100, 10), (textareaRef.current?.offsetWidth || 500) - 250), // Center roughly, keep in bounds
                        position: 'absolute'
                      }}
                    >
                      <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => {
                        const text = content.substring(selection.start, selection.end);
                        if (!text.trim()) return;
                        setAttachments(prev => [...prev, {
                          id: Date.now().toString(),
                          type: 'text',
                          content: text,
                          title: text.length > 20 ? `"${text.substring(0, 20)}..."` : `"${text}"`
                        }]);
                        const textarea = document.querySelector('textarea[name="chat-input"]') as HTMLTextAreaElement;
                        textarea?.focus();
                      }}>
                        <MessageSquare className="h-4 w-4 mr-1" />
                        {t('common.add_to_chat')}
                      </Button>
                      <Separator orientation="vertical" className="h-8" />
                      <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => {
                        // Directly trigger polish with selection
                        const text = content.substring(selection.start, selection.end);
                        sendMessage(`/polish-rewrite instruction="improve this"`, { skillArgs: { text } });
                      }}>
                        <Sparkles className="h-4 w-4 mr-1" />
                        {t('common.polish')}
                      </Button>
                      <Button variant="ghost" size="sm" className="h-8 px-2" onClick={() => {
                        // Directly trigger continue
                        const text = content.substring(selection.start, selection.end);
                        sendMessage(`/continue-routes`, { skillArgs: { current_context: text } });
                      }}>
                        <Feather className="h-4 w-4 mr-1" />
                        {t('common.continue')}
                      </Button>
                    </div>
                  )}
                </div>
              <div className="p-2 border-t flex justify-between items-center bg-muted/20">
                <div className="text-xs text-muted-foreground">
                  {t('common.words')}: {content.split(/\s+/).length} | {t('common.chars')}: {content.length} | {t('common.dirty')}: {dirty ? t('common.yes') : t('common.no')}
                </div>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => handleSlashSelect("polish-rewrite")}>
                    <Sparkles className="mr-2 h-4 w-4" />
                    {t('common.polish')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => handleSlashSelect("continue-routes")}>
                    <Feather className="mr-2 h-4 w-4" />
                    {t('common.continue')}
                  </Button>
                </div>
              </div>
              
              {/* Floating Composer for Preview (Draggable) */}
              {previewState && (
                <PreviewComposer 
                  title={previewState.title}
                  diffMode={previewState.diffMode}
                  onAccept={acceptPreview}
                  onReject={rejectPreview}
                  onRefine={(text) => sendMessage(`Refine the current draft based on this feedback: ${text}`, { skillArgs: { current_context: content } })}
                  onToggleDiff={() => setPreviewState(prev => prev ? ({ ...prev, diffMode: !prev.diffMode }) : null)}
                />
              )}
            </div>
            ) : (
              <div className="relative h-full flex flex-col bg-muted/5">
                <div className="p-6 pb-2 flex justify-between items-center">
                  <div className="text-2xl font-bold capitalize flex items-center gap-2">
                     <BookOpen className="h-6 w-6" />
                     {activeMemoryType}
                  </div>
                  <div className="flex gap-2">
                     <Button variant="outline" size="sm" onClick={rollbackMemory} disabled={memoryLoading || (activeMemoryType !== "timeline" && activeMemoryType !== "characters" && activeMemoryType !== "ledger")}>
                        <History className="mr-2 h-4 w-4" />
                        {t('common.rollback')}
                      </Button>
                  </div>
                </div>
                <Separator className="my-2" />
                <div className="flex-1 overflow-hidden relative">
                   <MemoryEditor
                      type={activeMemoryType}
                      content={memoryContent}
                      onChange={(val) => {
                        setMemoryContent(val);
                        setMemoryDirty(true);
                      }}
                      disabled={!activeNovelId || memoryLoading}
                    />
                </div>
              </div>
            )}
          </ResizablePanel>

          <ResizableHandle />

          {/* Right Panel: Agent/Skills */}
          <ResizablePanel defaultSize={30} minSize={20} maxSize={40}>
            <div className="h-full flex flex-row bg-muted/10 min-h-0">
              {showHistory && (
                <ChatSidebar 
                  activeSessionId={activeSessionId}
                  onSelectSession={setActiveSessionId}
                  novelId={activeNovelId}
                  refreshKey={refreshSessionsKey}
                />
              )}
              <div className="flex-1 flex flex-col min-w-0">
                <div className="flex items-center justify-between p-4 border-b shrink-0 bg-background/50 backdrop-blur z-10">
                  <div className="font-semibold flex items-center gap-2">
                    <Button variant="ghost" size="icon" className="h-6 w-6 mr-1" onClick={() => setShowHistory(!showHistory)} title="Toggle History">
                       <History className="h-4 w-4" />
                    </Button>
                    <Sparkles className="h-4 w-4" />
                    {t('common.agent_skills')}
                  </div>
                  <SettingsDialog />
                </div>
              
                <div ref={chatViewportRef} onScroll={handleChatScroll} className="flex-1 min-h-0 overflow-y-auto p-4 space-y-4">
                {messages.map((msg, i) => (
                  <div key={i} className={`flex gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                    <div className={`h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${msg.role === 'assistant' ? 'bg-primary text-primary-foreground' : 'bg-muted-foreground text-white'}`}>
                      {msg.role === 'assistant' ? 'AI' : 'U'}
                    </div>
                    <div className={`max-w-[90%] overflow-hidden ${msg.role === 'user' ? 'bg-primary text-primary-foreground p-3 rounded-lg text-sm' : 'w-full'}`}>
                      {msg.role === 'user' && msg.attachments && msg.attachments.length > 0 && (
                        <div className="mb-2 space-y-2">
                           {msg.attachments.map(att => (
                             <div key={att.id} className="bg-background/10 border border-white/20 rounded-md p-2 flex items-center gap-2">
                               <div className="bg-white/20 p-1 rounded-sm">
                                  <FileText className="h-3.5 w-3.5" />
                               </div>
                               <div className="flex flex-col min-w-0">
                                 <span className="font-medium text-xs truncate max-w-[200px]">{att.title}</span>
                                 <span className="text-[10px] opacity-70 truncate">{t('common.selected_text')}</span>
                               </div>
                             </div>
                           ))}
                        </div>
                      )}
                      {msg.role === 'assistant' ? (
                            <RunCard 
                              content={msg.content} 
                              skill={msg.skill}
                              isStreaming={msg.isStreaming}
                              patches={msg.patches}
                              data={msg.data}
                              router={msg.router}
                              onApplyPatches={handleApplyPatches}
                              onApplyChapter={handleApplyChapter}
                              onPreviewChapter={handlePreviewChapter}
                            />
                          ) : (
                        <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                      )}
                    </div>
                  </div>
                ))}
                {loading && !messages[messages.length-1]?.isStreaming && (
                   <div className="flex gap-3">
                     <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center text-primary-foreground text-xs font-bold shrink-0">AI</div>
                     <div className="bg-muted p-3 rounded-lg text-sm">{t('common.thinking')}</div>
                   </div>
                )}
              </div>

              {!followOutput && (
                <div className="absolute bottom-32 left-0 right-0 flex justify-center pointer-events-none z-20">
                  <Button variant="secondary" size="sm" className="pointer-events-auto shadow-md" onClick={() => { setFollowOutput(true); scrollToBottom(); }}>
                    <ArrowDown className="mr-2 h-4 w-4" />
                    {t('common.jump_to_latest')}
                  </Button>
                </div>
              )}

              <div className="p-4 border-t bg-background shrink-0 sticky bottom-0 z-30">
                <div className="relative">
                  {showSlash && (
                    <div className="absolute bottom-full mb-2 w-full z-50">
                      <Command className="rounded-lg border shadow-md max-h-[240px] overflow-hidden">
                        <CommandList>
                          <CommandGroup heading={t('common.agent_skills')}>
                            {skills
                              .filter((s) => s.name.startsWith(input.replace("/", "")) || input === "/")
                              .map((skill) => (
                              <CommandItem 
                                key={skill.name} 
                                onSelect={() => handleSlashSelect(skill.name)}
                                className="flex items-center justify-between cursor-pointer"
                              >
                                <div className="flex items-center gap-2">
                                  <Zap className="h-4 w-4 text-muted-foreground" />
                                  <span>{skill.name}</span>
                                </div>
                                <span className="text-xs text-muted-foreground">{skill.description}</span>
                              </CommandItem>
                            ))}
                          </CommandGroup>
                        </CommandList>
                      </Command>
                    </div>
                  )}
                  <Textarea 
                    name="chat-input"
                    placeholder={t('common.ask_placeholder')} 
                    className="min-h-[80px] resize-none pr-12 bg-background"
                    value={input}
                    onChange={handleInputChange}
                    onKeyDown={handleKeyDown}
                    disabled={loading}
                  />
                  {/* Inline Attachment Preview */}
                  {attachments.length > 0 && (
                    <div className="absolute bottom-full mb-2 left-0 w-full flex flex-wrap gap-2 px-1">
                      {attachments.map((att) => (
                        <div key={att.id} title={att.content} className="bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 border shadow-sm rounded-md pl-2 pr-1 py-1.5 text-xs flex items-center gap-2 max-w-[calc(100%-8px)] animate-in slide-in-from-bottom-2 fade-in duration-200">
                          <div className="bg-primary/10 p-1 rounded-sm text-primary">
                             <FileText className="h-3.5 w-3.5" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-medium truncate max-w-[240px]">{att.title}</span>
                            <span className="text-[10px] text-muted-foreground truncate">{t('common.selected_text')}</span>
                          </div>
                          <Separator orientation="vertical" className="h-4 mx-1" />
                          <Button 
                            variant="ghost" 
                            size="icon" 
                            className="h-5 w-5 rounded-full hover:bg-destructive/10 hover:text-destructive transition-colors"
                            onClick={() => setAttachments(prev => prev.filter(a => a.id !== att.id))}
                          >
                            <X className="h-3 w-3" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  )}
                  <Button 
                    size="icon" 
                    className="absolute right-2 bottom-2 h-8 w-8"
                    onClick={() => sendMessage()}
                    disabled={loading || !input.trim()}
                  >
                    <Send className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </div>
            </div>
          </ResizablePanel>
        </ResizablePanelGroup>
      </div>
    </div>
  )
}
