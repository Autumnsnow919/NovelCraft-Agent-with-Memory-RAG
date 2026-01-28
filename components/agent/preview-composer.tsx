import * as React from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Sparkles, Send, GripHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";

interface PreviewComposerProps {
  title: string;
  diffMode?: boolean;
  onAccept: () => void;
  onReject: () => void;
  onRefine: (text: string) => void;
  onToggleDiff: () => void;
}

export function PreviewComposer({ title, diffMode, onAccept, onReject, onRefine, onToggleDiff }: PreviewComposerProps) {
  const [position, setPosition] = React.useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = React.useState(false);
  const dragStartRef = React.useRef<{ x: number; y: number } | null>(null);
  const initialPosRef = React.useRef<{ x: number; y: number } | null>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    initialPosRef.current = { ...position };
    
    document.addEventListener("mousemove", handleMouseMove);
    document.addEventListener("mouseup", handleMouseUp);
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (!dragStartRef.current || !initialPosRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    
    setPosition({
      x: initialPosRef.current.x + dx,
      y: initialPosRef.current.y + dy
    });
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
    initialPosRef.current = null;
    document.removeEventListener("mousemove", handleMouseMove);
    document.removeEventListener("mouseup", handleMouseUp);
  };

  // Cleanup
  React.useEffect(() => {
    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
    };
  }, []);

  return (
    <div 
      className="absolute bottom-12 left-1/2 w-[90%] max-w-3xl bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80 border shadow-2xl rounded-xl p-3 flex flex-col gap-2 animate-in slide-in-from-bottom-5 z-50 ring-1 ring-border/50"
      style={{
        transform: `translate(calc(-50% + ${position.x}px), ${position.y}px)`,
        cursor: isDragging ? "grabbing" : "default",
        transition: isDragging ? "none" : "transform 0.1s ease-out"
      }}
    >
       <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
             <div 
                className="cursor-grab active:cursor-grabbing p-1 hover:bg-muted rounded text-muted-foreground"
                onMouseDown={handleMouseDown}
             >
                <GripHorizontal className="h-4 w-4" />
             </div>
             <span className="text-sm font-semibold text-primary flex items-center gap-1 select-none">
                <Sparkles className="h-4 w-4" />
                {t('agent.ai_draft')}
             </span>
             <span className="text-xs text-muted-foreground border-l pl-2 max-w-[200px] truncate hidden sm:block select-none">
                {title}
             </span>
          </div>
          <div className="flex gap-2">
             <Button 
                size="sm" 
                variant={diffMode ? "secondary" : "ghost"} 
                className="h-8 text-xs px-2 text-muted-foreground"
                onClick={onToggleDiff}
                title={diffMode ? t('agent.hide_diff') : t('agent.show_diff')}
             >
                {diffMode ? t('agent.hide_diff') : t('agent.show_diff')}
             </Button>
             <Button size="sm" variant="outline" className="h-8 text-xs px-3" onClick={onReject}>
                {t('common.reject')}
             </Button>
             <Button size="sm" className="h-8 text-xs bg-green-600 hover:bg-green-700 text-white px-3" onClick={onAccept}>
                {t('common.accept')}
             </Button>
          </div>
       </div>
       <div className="relative">
          <Input 
             placeholder={t('agent.refine_placeholder')} 
             className="pr-10 h-10 text-sm bg-muted/50 focus-visible:ring-primary/30"
             onKeyDown={(e) => {
                if (e.key === 'Enter') {
                   onRefine(e.currentTarget.value);
                   e.currentTarget.value = "";
                }
             }}
          />
          <Button size="icon" variant="ghost" className="absolute right-1 top-1 h-8 w-8 text-muted-foreground hover:text-primary">
             <Send className="h-4 w-4" />
          </Button>
       </div>
    </div>
  );
}
