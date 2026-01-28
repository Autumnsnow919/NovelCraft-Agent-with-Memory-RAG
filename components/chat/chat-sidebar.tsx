import * as React from "react";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Plus, Trash2, MoreHorizontal } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import { useTranslation } from "react-i18next";

interface ChatSession {
  id: string;
  title: string;
  updatedAt: string;
  _count: { messages: number };
}

interface ChatSidebarProps {
  activeSessionId: string | null;
  onSelectSession: (id: string | null) => void;
  novelId: string | null;
  refreshKey?: number;
}

export function ChatSidebar({ activeSessionId, onSelectSession, novelId, refreshKey }: ChatSidebarProps) {
  const { t } = useTranslation();
  const [sessions, setSessions] = React.useState<ChatSession[]>([]);

  const fetchSessions = React.useCallback(async () => {
    if (!novelId) return;
    try {
      const res = await fetch(`/api/chats?novelId=${novelId}`);
      if (res.ok) {
        const data = await res.json();
        setSessions(data);
      }
    } catch (e) {
      console.error(e);
    }
  }, [novelId]);

  React.useEffect(() => {
    fetchSessions();
  }, [fetchSessions, refreshKey]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!confirm("Delete this chat?")) return;
    await fetch(`/api/chats/${id}`, { method: "DELETE" });
    if (activeSessionId === id) onSelectSession(null);
    fetchSessions();
  };

  return (
    <div className="flex flex-col h-full border-r bg-muted/10 w-48 shrink-0">
      <div className="p-3 border-b flex items-center justify-between">
        <span className="font-semibold text-xs text-muted-foreground uppercase tracking-wider">History</span>
        <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => onSelectSession(null)} title="New Chat">
          <Plus className="h-4 w-4" />
        </Button>
      </div>
      <ScrollArea className="flex-1">
        <div className="p-2 space-y-1">
          {sessions.map((session) => (
            <div
              key={session.id}
              className={cn(
                "group flex items-center justify-between p-2 rounded-md cursor-pointer text-xs hover:bg-accent/50 transition-colors",
                activeSessionId === session.id && "bg-accent text-accent-foreground"
              )}
              onClick={() => onSelectSession(session.id)}
            >
              <div className="flex flex-col min-w-0 overflow-hidden">
                <span className="truncate font-medium">{session.title}</span>
                <span className="text-[10px] text-muted-foreground truncate opacity-70">
                  {new Date(session.updatedAt).toLocaleDateString()}
                </span>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="icon" className="h-5 w-5 opacity-0 group-hover:opacity-100">
                    <MoreHorizontal className="h-3 w-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-32">
                  <DropdownMenuItem onClick={(e) => handleDelete(e as any, session.id)} className="text-destructive text-xs">
                    <Trash2 className="h-3 w-3 mr-2" />
                    {t('chat.delete')}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          ))}
          {sessions.length === 0 && (
             <div className="text-[10px] text-muted-foreground text-center py-4 italic">
                {t('chat.no_history')}
             </div>
          )}
        </div>
      </ScrollArea>
    </div>
  );
}
