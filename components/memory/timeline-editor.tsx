"use client"

import * as React from "react"
import { TimelineEvent } from "@/types/memory"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Plus, Trash2, Calendar, Clock } from "lucide-react"
import { useTranslation } from "react-i18next";

interface TimelineEditorProps {
  content: string;
  onChange: (newContent: string) => void;
}

export function TimelineEditor({ content, onChange }: TimelineEditorProps) {
  const { t } = useTranslation();
  const [events, setEvents] = React.useState<TimelineEvent[]>([]);

  React.useEffect(() => {
    try {
      const parsed = JSON.parse(content || "[]");
      setEvents(Array.isArray(parsed) ? parsed : []);
    } catch (e) {
      setEvents([]);
    }
  }, [content]);

  const updateEvent = (index: number, field: keyof TimelineEvent, value: any) => {
    const updated = [...events];
    updated[index] = { ...updated[index], [field]: value };
    setEvents(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const addEvent = () => {
    const newEvent: TimelineEvent = {
      id: crypto.randomUUID(),
      chapterNo: 0,
      timestamp: "",
      description: "",
      participants: []
    };
    // Prepend or append? Usually append for timeline.
    const updated = [...events, newEvent];
    setEvents(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const removeEvent = (index: number) => {
    const updated = events.filter((_, i) => i !== index);
    setEvents(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  return (
    <div className="space-y-4 p-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">{t('memory.timeline_title', { count: events.length })}</h3>
        <Button onClick={addEvent} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          {t('memory.add_event')}
        </Button>
      </div>

      <div className="relative border-l-2 border-muted ml-4 space-y-8 pb-4">
        {events.map((event, i) => (
          <div key={event.id || i} className="relative pl-6">
            {/* Timeline Dot */}
            <div className="absolute -left-[9px] top-4 h-4 w-4 rounded-full bg-background border-2 border-primary" />
            
            <Card>
              <CardContent className="pt-6 space-y-4">
                <div className="flex justify-between items-start gap-4">
                  <div className="grid gap-4 flex-1">
                     <div className="flex gap-4">
                        <div className="space-y-1 flex-1">
                          <Label className="text-xs text-muted-foreground flex items-center gap-1">
                            <Clock className="h-3 w-3" /> {t('memory.timestamp')}
                          </Label>
                          <Input 
                            value={event.timestamp} 
                            onChange={(e) => updateEvent(i, "timestamp", e.target.value)}
                            className="h-8"
                          />
                        </div>
                        <div className="space-y-1 w-24">
                          <Label className="text-xs text-muted-foreground">{t('memory.chapter')}</Label>
                          <Input 
                            type="number"
                            value={event.chapterNo} 
                            onChange={(e) => updateEvent(i, "chapterNo", parseInt(e.target.value) || 0)}
                            className="h-8"
                          />
                        </div>
                     </div>
                     <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">{t('common.description')}</Label>
                        <Textarea 
                          value={event.description} 
                          onChange={(e) => updateEvent(i, "description", e.target.value)}
                          className="min-h-[60px]"
                        />
                     </div>
                     <div className="space-y-1">
                        <Label className="text-xs text-muted-foreground">{t('memory.participants')}</Label>
                        <Input 
                          value={Array.isArray(event.participants) ? event.participants.join(", ") : event.participants}
                          onChange={(e) => updateEvent(i, "participants", e.target.value.split(",").map(s => s.trim()).filter(Boolean))}
                          className="h-8"
                        />
                     </div>
                  </div>
                  <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive shrink-0 mt-1" onClick={() => removeEvent(i)}>
                    <Trash2 className="h-3 w-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        ))}
      </div>
    </div>
  );
}
