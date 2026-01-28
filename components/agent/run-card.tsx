import * as React from "react"
import { Card, CardContent, CardHeader, CardFooter } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Sparkles, Clock, Copy, Check, GitCommit, Play, Ban, Split, Brain, ChevronRight, ChevronDown, Wrench, Lightbulb } from "lucide-react"
import { PatchResult } from "@/types/editor"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { useTranslation } from "react-i18next";

interface RunCardProps {
  content: string;
  skill?: string;
  model?: string;
  latency?: number;
  isStreaming?: boolean;
  patches?: PatchResult;
  data?: any; // Generic JSON data (e.g. routes)
  router?: {
    rationale?: string;
    confidence?: string;
  };
  onApplyPatches?: (patches: PatchResult) => void;
  onApplyChapter?: (title: string, content: string) => void;
  onPreviewChapter?: (title: string, content: string) => void;
}

export function RunCard({ content, skill, model, latency, isStreaming, patches, data, router, onApplyPatches, onApplyChapter, onPreviewChapter }: RunCardProps) {
  const { t } = useTranslation();
  const [copied, setCopied] = React.useState(false);
  const [applied, setApplied] = React.useState(false);
  const [rejected, setRejected] = React.useState(false);
  const [autoPreviewed, setAutoPreviewed] = React.useState(false);

  // Reset rejected state if content changes (new generation)
  React.useEffect(() => {
    setRejected(false);
    setApplied(false);
    setAutoPreviewed(false);
  }, [content]);
  const [showRaw, setShowRaw] = React.useState(false);
  const [thinkingOpen, setThinkingOpen] = React.useState(true);

  // New Segment-based Parsing Logic for Execution Chain
  type Segment = 
    | { type: 'thinking', content: string; isOpen?: boolean }
    | { type: 'tool', content: string; isOpen?: boolean }
    | { type: 'system', content: string }
    | { type: 'text', content: string };

  const parseSegments = (text: string): Segment[] => {
    const segments: Segment[] = [];
    let currentIndex = 0;
    
    // Helper to add text segment if not empty
    const addText = (content: string) => {
      if (content) segments.push({ type: 'text', content });
    };

    while (currentIndex < text.length) {
      // Search for next tag start or system marker
      const thinkingStart = text.indexOf('<thinking>', currentIndex);
      const toolStart = text.indexOf('<tool_code>', currentIndex);
      const systemStart = text.indexOf('> [System]', currentIndex);
      
      // Find the earliest occurrence
      const indices = [thinkingStart, toolStart, systemStart].filter(i => i !== -1);
      if (indices.length === 0) {
        // No more tags, rest is text
        addText(text.substring(currentIndex));
        break;
      }
      
      const nextIndex = Math.min(...indices);
      
      // Add preceding text
      if (nextIndex > currentIndex) {
        addText(text.substring(currentIndex, nextIndex));
      }
      
      if (nextIndex === thinkingStart) {
        const endTag = '</thinking>';
        const endIndex = text.indexOf(endTag, nextIndex);
        if (endIndex === -1) {
          // Open tag, rest is content
          segments.push({ type: 'thinking', content: text.substring(nextIndex + 10), isOpen: true });
          break;
        } else {
          segments.push({ type: 'thinking', content: text.substring(nextIndex + 10, endIndex) });
          currentIndex = endIndex + endTag.length;
        }
      } else if (nextIndex === toolStart) {
        const endTag = '</tool_code>';
        const endIndex = text.indexOf(endTag, nextIndex);
        if (endIndex === -1) {
          segments.push({ type: 'tool', content: text.substring(nextIndex + 11), isOpen: true });
          break;
        } else {
          segments.push({ type: 'tool', content: text.substring(nextIndex + 11, endIndex) });
          currentIndex = endIndex + endTag.length;
        }
      } else if (nextIndex === systemStart) {
        // System lines usually end with newline
        const endIndex = text.indexOf('\n', nextIndex);
        if (endIndex === -1) {
           segments.push({ type: 'system', content: text.substring(nextIndex + 10).trim() }); // +10 for "> [System]"? No, let's keep the whole line maybe?
           // Actually regex was (^> \[System\].*) which matches the whole line including marker.
           // Let's keep the marker for now or strip it? The previous code: content: match[3].trim() which INCLUDED "> [System]" because group 3 was the whole line.
           // Let's just take the content after "> [System]" to be cleaner?
           // The previous regex was `(^> \[System\].*)`. match[3] is the whole line.
           segments.push({ type: 'system', content: text.substring(nextIndex).trim() });
           break;
        } else {
           segments.push({ type: 'system', content: text.substring(nextIndex, endIndex).trim() });
           currentIndex = endIndex + 1;
        }
      }
    }
    
    return segments;
  };

  const segments = React.useMemo(() => parseSegments(content), [content]);
  
  // Auto-Preview Effect
  React.useEffect(() => {
    if (!onPreviewChapter || isStreaming || autoPreviewed) return;
    
    const toolSegment = segments.find(s => s.type === 'tool' && s.content.includes('"preview_chapter"'));
    if (toolSegment) {
       const toolRegex = /console\.log\s*\(\s*"([^"]+)"\s*,\s*({[\s\S]*?})\s*\)/;
       const match = toolSegment.content.match(toolRegex);
       if (match && match[1] === "preview_chapter") {
          try {
             const args = JSON.parse(match[2]);
             // Trigger preview
             onPreviewChapter(args.title, args.content);
             setAutoPreviewed(true);
          } catch(e) {}
       }
    }
  }, [segments, isStreaming, autoPreviewed, onPreviewChapter]);

  // Determine if we have any structured content to decide on raw view
  const hasStructuredContent = segments.some(s => s.type !== 'text');
  const hasStructuredView = hasStructuredContent || !!patches || (Array.isArray(data) && data.length > 0);
  
  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleApply = () => {
    if (patches && onApplyPatches) {
      onApplyPatches(patches);
      setApplied(true);
      setTimeout(() => setApplied(false), 2000);
    }
  };

  return (
    <Card className="border-l-4 border-l-primary/50 shadow-sm bg-muted/30 overflow-hidden">
      <CardHeader className="p-3 pb-2 flex flex-col gap-2 space-y-0">
        <div className="flex flex-row items-center justify-between w-full">
          <div className="flex items-center gap-2">
            {skill ? (
              <Badge variant="secondary" className="text-xs font-mono flex items-center gap-1 bg-primary/10 text-primary hover:bg-primary/20 border-primary/20">
                <Sparkles className="h-3 w-3" />
                {skill}
              </Badge>
            ) : (
              <Badge variant="outline" className="text-xs font-mono flex items-center gap-1 text-muted-foreground">
                <Brain className="h-3 w-3" />
                {t('agent.general_chat')}
              </Badge>
            )}
            {model && (
               <span className="text-[10px] text-muted-foreground font-mono bg-muted px-1 rounded">{model}</span>
            )}
          </div>
          <div className="flex items-center gap-2">
            {latency && (
              <span className="text-[10px] text-muted-foreground flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {latency}ms
              </span>
            )}
            <Button variant="ghost" size="icon" className="h-6 w-6" onClick={handleCopy}>
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            </Button>
          </div>
        </div>
      {/* Router Rationale */}
      {router?.rationale && (
        <div className="flex items-start gap-2 text-[10px] text-muted-foreground bg-background/50 p-1.5 rounded border border-dashed mx-3 mb-2">
          <Brain className="h-3 w-3 mt-0.5 shrink-0 text-primary" />
          <div>
            <span className="font-semibold">{t('agent.router')}:</span> {router.rationale}
            {router.confidence && <span className="ml-1 opacity-70">(Conf: {parseFloat(router.confidence).toFixed(2)})</span>}
          </div>
          <div className="ml-auto text-[9px] opacity-40 font-mono self-start">
             v{new Date().getHours()}.{new Date().getMinutes()}
          </div>
        </div>
      )}
      </CardHeader>

      {/* Structured Execution Chain */}
      {segments.map((segment, index) => (
        <React.Fragment key={index}>
          {segment.type === 'thinking' && (
             <div className="px-3 pb-2">
              <Collapsible open={thinkingOpen} onOpenChange={setThinkingOpen} className="border rounded-md bg-background/50">
                <CollapsibleTrigger asChild>
                  <Button variant="ghost" size="sm" className="w-full justify-start h-8 text-xs text-muted-foreground hover:text-primary">
                    {thinkingOpen ? <ChevronDown className="h-3 w-3 mr-2" /> : <ChevronRight className="h-3 w-3 mr-2" />}
                    <Lightbulb className="h-3 w-3 mr-2" />
                    {t('agent.thinking_process')}
                    {segment.isOpen && <span className="ml-2 animate-pulse text-primary">●</span>}
                  </Button>
                </CollapsibleTrigger>
                <CollapsibleContent>
                  <div className="p-3 pt-0 text-xs text-muted-foreground whitespace-pre-wrap border-t border-dashed mt-1 font-mono">
                    {segment.content}
                  </div>
                </CollapsibleContent>
              </Collapsible>
            </div>
          )}

          {segment.type === 'tool' && (
            <div className="px-3 pb-2">
               <div className="bg-slate-950 text-slate-50 rounded-md p-3 text-xs font-mono border border-slate-800 shadow-inner">
                  {/* Try to parse tool call for better UI */}
                  {(() => {
                    const toolRegex = /console\.log\s*\(\s*"([^"]+)"\s*,\s*({[\s\S]*?})\s*\)/;
                    const match = segment.content.match(toolRegex);
                    if (match) {
                      const toolName = match[1];
                      let args = {};
                      try {
                        args = JSON.parse(match[2]);
                      } catch (e) {
                        return (
                          <>
                            <div className="flex items-center gap-2 mb-2 text-blue-400 border-b border-slate-800 pb-2">
                               <Wrench className="h-3 w-3" />
                               <span className="font-bold">{t('agent.tool_execution')}</span>
                               {segment.isOpen && <span className="ml-auto animate-pulse">{t('agent.running')}</span>}
                            </div>
                            <pre className="overflow-x-auto text-blue-100/90 whitespace-pre-wrap">{segment.content}</pre>
                          </>
                        );
                      }
                      
                      return (
                        <div className="flex flex-col gap-2">
                           <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-1">
                              <div className="flex items-center gap-2">
                                <Wrench className="h-3 w-3 text-purple-400" />
                                <span className="text-purple-400 font-semibold">{t('agent.function')}:</span>
                                <span className="text-green-300 font-bold">{toolName}</span>
                              </div>
                              {segment.isOpen && <span className="text-[10px] animate-pulse text-blue-400">{t('agent.running')}</span>}
                           </div>
                           
                           {/* SPECIAL RENDER FOR PREVIEW_CHAPTER */}
                           {toolName === "preview_chapter" && !isStreaming ? (
                             <div className="bg-background border border-border rounded-md p-3 mt-2">
                               <div className="flex items-center gap-2 mb-2 text-primary font-bold">
                                 <Sparkles className="h-4 w-4" />
                                 {t('agent.new_chapter_proposal')}
                               </div>
                               
                               {autoPreviewed ? (
                                  <div className="flex flex-col gap-2">
                                      <div className="text-xs text-muted-foreground italic flex items-center gap-2 bg-muted/30 p-2 rounded border border-primary/20">
                                         <Lightbulb className="h-3 w-3 text-primary" />
                                         {t('agent.draft_loaded')}
                                      </div>
                                      <Button size="sm" variant="ghost" className="h-6 text-[10px] self-start" onClick={() => onPreviewChapter && onPreviewChapter(args.title, args.content)}>
                                         {t('agent.reopen_preview')}
                                      </Button>
                                  </div>
                               ) : (
                               <>
                               <div className="text-sm font-semibold mb-1 text-foreground">
                                 {t('agent.title_label')}: {args.title}
                               </div>
                               <div className="max-h-[300px] overflow-y-auto bg-muted/30 p-2 rounded text-xs text-muted-foreground whitespace-pre-wrap font-mono mb-3">
                                 {args.content}
                               </div>
                               <div className="flex gap-2">
                                 <Button 
                                   size="sm" 
                                   className="flex-1 bg-green-600 hover:bg-green-700 text-white"
                                   onClick={() => {
                                     if (onApplyChapter) {
                                       onApplyChapter(args.title, args.content);
                                       setApplied(true);
                                       // Reset rejection if they change mind
                                       setRejected(false);
                                     }
                                   }}
                                   disabled={applied}
                                 >
                                   <Check className="h-3 w-3 mr-2" />
                                   {applied ? t('agent.created') : t('agent.approve_create')}
                                 </Button>
                                 <Button 
                                   size="sm" 
                                   variant="outline" 
                                   className="flex-1"
                                   onClick={() => setRejected(true)}
                                   disabled={applied || rejected}
                                 >
                                   <Ban className="h-3 w-3 mr-2" />
                                   {t('common.reject')}
                                 </Button>
                               </div>
                               {rejected && (
                                 <div className="flex flex-col gap-2 mt-2">
                                    <div className="text-xs text-destructive text-center font-medium bg-destructive/10 p-1 rounded">{t('agent.proposal_rejected')}</div>
                                    <div className="text-[10px] text-muted-foreground text-center">
                                       {t('agent.proposal_rejected_hint')}
                                    </div>
                                 </div>
                               )}
                               </>
                               )}
                             </div>
                           ) : (
                             <div className="flex flex-col gap-1 pl-2">
                                {Object.entries(args).map(([key, value]) => (
                                  <div key={key} className="flex flex-col">
                                     <span className="text-slate-500 font-semibold mb-0.5">{key}:</span>
                                     <div className="text-slate-300 whitespace-pre-wrap bg-slate-900/50 p-2 rounded border border-slate-800/50">
                                       {typeof value === 'string' && value.length > 200 
                                         ? value.substring(0, 200) + t('agent.truncated') 
                                         : typeof value === 'object' 
                                            ? JSON.stringify(value, null, 2)
                                            : String(value)}
                                     </div>
                                  </div>
                                ))}
                             </div>
                           )}
                        </div>
                      );
                    }
                    return (
                      <>
                        <div className="flex items-center gap-2 mb-2 text-blue-400 border-b border-slate-800 pb-2">
                           <Wrench className="h-3 w-3" />
                           <span className="font-bold">{t('agent.tool_execution')}</span>
                           {segment.isOpen && <span className="ml-auto animate-pulse">{t('agent.running')}</span>}
                        </div>
                        <pre className="overflow-x-auto text-blue-100/90 whitespace-pre-wrap">{segment.content}</pre>
                      </>
                    );
                  })()}
               </div>
            </div>
          )}

          {segment.type === 'system' && (
            <div className="px-3 pb-2">
               <div className="bg-muted/50 rounded-md p-2 text-[10px] font-mono border text-muted-foreground break-all flex items-start gap-2">
                  <div className="mt-0.5 min-w-[3px] h-[3px] rounded-full bg-muted-foreground/50" />
                  {segment.content.replace(/^> \[System\]\s*/, '')}
               </div>
            </div>
          )}
        </React.Fragment>
      ))}

      {/* Render Final Text Content */}
      {/* We only render 'text' segments that are NOT just whitespace between blocks, unless it's the ONLY content */}
      {segments.filter(s => s.type === 'text').map((s, i) => {
         // Heuristic: If we have structured content, ignore text segments that are likely just newlines between tags
         if (hasStructuredContent && !s.content.trim()) return null;
         
         return (
           <CardContent key={i} className="p-3 pt-0 text-sm leading-relaxed whitespace-pre-wrap font-mono text-xs text-muted-foreground">
               {s.content}
               {isStreaming && i === segments.filter(seg => seg.type === 'text').length - 1 && !segments.some(seg => seg.isOpen) && (
                  <span className="inline-block w-2 h-4 ml-1 align-middle bg-primary animate-pulse" />
               )}
           </CardContent>
         );
      })}
      
      {/* Fallback for empty/loading */}
      {isStreaming && segments.length === 0 && (
         <CardContent className="p-3 pt-0 text-sm font-mono text-xs text-muted-foreground">
            <span className="inline-block w-2 h-4 ml-1 align-middle bg-primary animate-pulse" />
         </CardContent>
      )}


      {/* Options/Routes Visualization */}
      {!isStreaming && Array.isArray(data) && data.length > 0 && (
        <CardContent className="p-3 pt-0 flex flex-col gap-2">
          <div className="flex items-center gap-2 mb-1 text-xs font-medium text-muted-foreground">
             <Split className="h-3 w-3" />
             <span>Suggested Options</span>
          </div>
          <div className="grid grid-cols-1 gap-2">
            {data.map((item: any, idx: number) => (
              <div key={idx} className="bg-background border rounded-md p-3 text-sm hover:border-primary/50 transition-colors group relative">
                <div className="font-semibold text-primary mb-1 flex justify-between items-start">
                  <span>{item.title || `Option ${idx + 1}`}</span>
                  {item.patches && onApplyPatches && (
                    <Button 
                      size="sm" 
                      variant="secondary" 
                      className="h-6 text-[10px] opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => onApplyPatches(item)} // Pass the whole item as patch result? 
                      // Wait, onApplyPatches expects PatchResult. 
                      // If item has { patches: [...] }, it matches PatchResult shape roughly if we ignore 'preview'/'explain' structure matching exactly or if we cast it.
                      // Ideally item IS a PatchResult + title/rationale.
                    >
                      Apply
                    </Button>
                  )}
                </div>
                {item.rationale && <div className="text-xs text-muted-foreground mb-2">{item.rationale}</div>}
                {item.conflict && <div className="text-xs mb-1"><span className="font-medium">Conflict:</span> {item.conflict}</div>}
                {item.opener && <div className="text-xs text-muted-foreground italic mt-2 border-l-2 pl-2">"{item.opener}"</div>}
                {item.preview && typeof item.preview === 'string' && (
                   <div className="text-xs text-muted-foreground italic mt-2 border-l-2 pl-2 line-clamp-3">"{item.preview}"</div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      )}

      {/* Patches Visualization */}
      {patches && !rejected && (
        <CardFooter className="p-3 pt-0 flex flex-col gap-2">
          <div className="w-full bg-background border rounded-md p-2 text-xs font-mono">
             <div className="flex items-center gap-2 mb-1 text-muted-foreground">
               <GitCommit className="h-3 w-3" />
               <span>{t('agent.suggested_changes')}</span>
             </div>
             {patches.explain && patches.explain.length > 0 && (
               <ul className="list-disc list-inside mb-2 text-muted-foreground">
                 {patches.explain.map((ex: string, i: number) => <li key={i}>{ex}</li>)}
               </ul>
             )}
             {patches.preview ? (
               <div className="grid grid-cols-2 gap-2 max-h-[240px] overflow-y-auto">
                 <div className="bg-red-500/10 p-2 rounded">
                   <div className="text-[10px] opacity-50 mb-1 font-bold">{t('agent.before')}</div>
                   <div className="text-red-700 dark:text-red-300 whitespace-pre-wrap">{patches.preview.before_excerpt}</div>
                 </div>
                 <div className="bg-green-500/10 p-2 rounded">
                   <div className="text-[10px] opacity-50 mb-1 font-bold">{t('agent.after')}</div>
                   <div className="text-green-700 dark:text-green-300 whitespace-pre-wrap">{patches.preview.after_excerpt}</div>
                 </div>
               </div>
             ) : (
               <div className="text-muted-foreground italic">
                 {patches.patches.length} {t('agent.patches_ready')}
               </div>
             )}
          </div>
          
          <div className="flex w-full gap-2">
            <Button size="sm" className="flex-1" onClick={handleApply} disabled={applied}>
              {applied ? (
                <>
                  <Check className="mr-2 h-3 w-3" /> {t('agent.applied')}
                </>
              ) : (
                <>
                  <Play className="mr-2 h-3 w-3" /> {t('agent.apply_to_editor')}
                </>
              )}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setRejected(true)}>
              <Ban className="mr-2 h-3 w-3" />
              {t('common.reject')}
            </Button>
          </div>
        </CardFooter>
      )}

      {/* Toggle Raw */}
      {!isStreaming && hasStructuredView && (
        <div 
          className="px-3 py-1 bg-muted/50 text-[10px] text-muted-foreground text-center cursor-pointer hover:bg-muted"
          onClick={() => setShowRaw(!showRaw)}
        >
          {showRaw ? t('agent.hide_raw') : t('agent.show_raw')}
        </div>
      )}
    </Card>
  )
}
