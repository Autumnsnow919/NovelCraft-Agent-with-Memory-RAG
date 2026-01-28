"use client"

import * as React from "react"
import { LedgerItem } from "@/types/memory"
import { Card, CardContent } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus, Trash2, CheckCircle2, HelpCircle, XCircle } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { useTranslation } from "react-i18next";

interface LedgerEditorProps {
  content: string;
  onChange: (newContent: string) => void;
}

export function LedgerEditor({ content, onChange }: LedgerEditorProps) {
  const { t } = useTranslation();
  const [items, setItems] = React.useState<LedgerItem[]>([]);

  React.useEffect(() => {
    try {
      const parsed = JSON.parse(content || "[]");
      setItems(Array.isArray(parsed) ? parsed : []);
    } catch (e) {
      setItems([]);
    }
  }, [content]);

  const updateItem = (index: number, field: keyof LedgerItem, value: any) => {
    const updated = [...items];
    updated[index] = { ...updated[index], [field]: value };
    setItems(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const addItem = () => {
    const newItem: LedgerItem = {
      id: `f_${Date.now()}`,
      status: "planted",
      description: "",
      chapterNo: 0
    };
    const updated = [newItem, ...items]; // Newest first
    setItems(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const removeItem = (index: number) => {
    const updated = items.filter((_, i) => i !== index);
    setItems(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case "resolved": return "bg-green-500/10 text-green-500 hover:bg-green-500/20";
      case "dropped": return "bg-red-500/10 text-red-500 hover:bg-red-500/20";
      default: return "bg-yellow-500/10 text-yellow-500 hover:bg-yellow-500/20";
    }
  };

  return (
    <div className="space-y-4 p-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">Foreshadowing Ledger ({items.length})</h3>
        <Button onClick={addItem} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Add Item
        </Button>
      </div>

      <div className="grid gap-4">
        {items.map((item, i) => (
          <Card key={item.id || i} className="overflow-hidden">
             <div className={`h-1 w-full ${item.status === 'resolved' ? 'bg-green-500' : item.status === 'dropped' ? 'bg-red-500' : 'bg-yellow-500'}`} />
            <CardContent className="pt-4 space-y-4">
              <div className="flex justify-between items-start gap-4">
                 <div className="flex-1 space-y-4">
                    <div className="flex gap-4">
                       <div className="w-32">
                         <Select value={item.status} onValueChange={(v) => updateItem(i, "status", v)}>
                            <SelectTrigger className={`h-8 ${getStatusColor(item.status)} border-none`}>
                               <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                               <SelectItem value="planted">{t('memory.planted')}</SelectItem>
                               <SelectItem value="resolved">{t('memory.resolved')}</SelectItem>
                               <SelectItem value="dropped">{t('memory.dropped')}</SelectItem>
                            </SelectContent>
                         </Select>
                       </div>
                       <div className="flex-1">
                          <Input 
                            value={item.description} 
                            onChange={(e) => updateItem(i, "description", e.target.value)}
                            placeholder={t('memory.ledger_placeholder')}
                            className="h-8 font-medium"
                          />
                       </div>
                    </div>
                    
                    {item.status === 'resolved' && (
                      <div className="space-y-1 bg-muted/30 p-2 rounded-md">
                        <Label className="text-xs text-muted-foreground">{t('memory.resolution')}</Label>
                        <Textarea 
                          value={item.resolution || ""}
                          onChange={(e) => updateItem(i, "resolution", e.target.value)}
                          placeholder={t('memory.resolution_placeholder')}
                          className="h-20"
                        />
                      </div>
                    )}
                 </div>
                 
                 <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-destructive" onClick={() => removeItem(i)}>
                    <Trash2 className="h-4 w-4" />
                 </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
