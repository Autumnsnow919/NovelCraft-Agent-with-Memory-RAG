"use client"

import * as React from "react"
import { useTheme } from "next-themes"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Settings, Loader2 } from "lucide-react"
import { toast } from "sonner"

import { useTranslation } from "react-i18next";

export function SettingsDialog() {
  const { t } = useTranslation();
  const { setTheme, theme } = useTheme()
  const [activeTab, setActiveTab] = React.useState("ai")
  const [loading, setLoading] = React.useState(false)
  
  // AI Settings State
  const [provider, setProvider] = React.useState("openai")
  const [baseUrl, setBaseUrl] = React.useState("https://api.openai.com/v1")
  const [apiKey, setApiKey] = React.useState("")
  const [model, setModel] = React.useState("gpt-4o")
  
  // Load initial settings
  React.useEffect(() => {
    const fetchSettings = async () => {
        try {
            const res = await fetch('/api/settings/providers');
            if (res.ok) {
                const data = await res.json();
                const active = data.providers.find((p: any) => p.isActive);
                if (active) {
                    setProvider(active.name);
                    setBaseUrl(active.baseUrl);
                    setModel(active.model);
                    // apiKey is hidden (********), so we don't set it unless user wants to change it
                }
            }
        } catch (e) {
            console.error("Failed to load settings", e);
        }
    };
    fetchSettings();
  }, []);

  const handleSaveAI = async () => {
    setLoading(true);
    try {
        const res = await fetch('/api/settings/providers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                name: provider,
                baseUrl,
                apiKey: apiKey || undefined, // Only send if changed/provided
                model,
                isActive: true
            })
        });
        
        if (!res.ok) throw new Error("Failed to save");
        
        toast.success(t('messages.ai_settings_saved'));
    } catch (e) {
        toast.error(t('messages.failed_save_settings'));
    } finally {
        setLoading(false);
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon">
          <Settings className="h-5 w-5" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <DialogHeader>
          <DialogTitle>{t('settings.title')}</DialogTitle>
          <DialogDescription>
            {t('settings.description')}
          </DialogDescription>
        </DialogHeader>
        
        <Tabs defaultValue="ai" className="w-full" onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="ai">{t('settings.ai_model')}</TabsTrigger>
            <TabsTrigger value="general">{t('settings.general')}</TabsTrigger>
          </TabsList>
          
          <TabsContent value="ai" className="space-y-4 py-4">
            <div className="space-y-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="provider" className="text-right">{t('settings.provider')}</Label>
                  <div className="col-span-3">
                      <Select value={provider} onValueChange={setProvider}>
                        <SelectTrigger>
                          <SelectValue placeholder={t('settings.select_provider')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="openai">OpenAI</SelectItem>
                          <SelectItem value="anthropic">Anthropic</SelectItem>
                          <SelectItem value="gemini">Google Gemini</SelectItem>
                          <SelectItem value="ollama">Ollama (Local)</SelectItem>
                          <SelectItem value="custom">Custom (OpenAI Compatible)</SelectItem>
                        </SelectContent>
                      </Select>
                  </div>
                </div>

                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="baseUrl" className="text-right">{t('settings.base_url')}</Label>
                  <Input 
                    id="baseUrl" 
                    value={baseUrl} 
                    onChange={(e) => setBaseUrl(e.target.value)} 
                    className="col-span-3" 
                  />
                </div>

                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="model" className="text-right">{t('settings.model_name')}</Label>
                  <Input 
                    id="model" 
                    value={model} 
                    onChange={(e) => setModel(e.target.value)} 
                    className="col-span-3" 
                    placeholder="e.g. gpt-4o, claude-3-opus"
                  />
                </div>

                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="apiKey" className="text-right">{t('settings.api_key')}</Label>
                  <Input 
                    id="apiKey" 
                    type="password"
                    value={apiKey} 
                    onChange={(e) => setApiKey(e.target.value)} 
                    className="col-span-3" 
                    placeholder={t('settings.api_key_placeholder')}
                  />
                </div>
            </div>
            
            <div className="flex justify-end pt-4">
                <Button onClick={handleSaveAI} disabled={loading}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    {t('settings.save_changes')}
                </Button>
            </div>
          </TabsContent>
          
          <TabsContent value="general" className="space-y-4 py-4">
            <div className="space-y-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label className="text-right">{t('settings.theme')}</Label>
                  <div className="col-span-3 flex gap-2">
                      <Button 
                        variant={theme === 'light' ? 'default' : 'outline'} 
                        size="sm" 
                        onClick={() => setTheme('light')}
                      >
                        Light
                      </Button>
                      <Button 
                        variant={theme === 'dark' ? 'default' : 'outline'} 
                        size="sm" 
                        onClick={() => setTheme('dark')}
                      >
                        Dark
                      </Button>
                      <Button 
                        variant={theme === 'system' ? 'default' : 'outline'} 
                        size="sm" 
                        onClick={() => setTheme('system')}
                      >
                        System
                      </Button>
                  </div>
                </div>
                
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label className="text-right">{t('settings.language')}</Label>
                   <div className="col-span-3">
                      <Select defaultValue="en">
                        <SelectTrigger>
                          <SelectValue placeholder={t('settings.select_language')} />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="zh">Chinese (简体中文)</SelectItem>
                          <SelectItem value="ja">Japanese (日本語)</SelectItem>
                        </SelectContent>
                      </Select>
                   </div>
                </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
