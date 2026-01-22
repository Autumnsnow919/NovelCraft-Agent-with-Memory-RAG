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

export function SettingsDialog() {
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
        
        toast.success("AI Settings saved successfully");
    } catch (e) {
        toast.error("Failed to save settings");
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
          <DialogTitle>Settings</DialogTitle>
          <DialogDescription>
            Configure your application preferences.
          </DialogDescription>
        </DialogHeader>
        
        <Tabs defaultValue="ai" className="w-full" onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="ai">AI Model</TabsTrigger>
            <TabsTrigger value="general">General</TabsTrigger>
          </TabsList>
          
          <TabsContent value="ai" className="space-y-4 py-4">
            <div className="space-y-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="provider" className="text-right">Provider</Label>
                  <div className="col-span-3">
                      <Select value={provider} onValueChange={setProvider}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select provider" />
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
                  <Label htmlFor="baseUrl" className="text-right">Base URL</Label>
                  <Input 
                    id="baseUrl" 
                    value={baseUrl} 
                    onChange={(e) => setBaseUrl(e.target.value)} 
                    className="col-span-3" 
                  />
                </div>

                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="model" className="text-right">Model Name</Label>
                  <Input 
                    id="model" 
                    value={model} 
                    onChange={(e) => setModel(e.target.value)} 
                    className="col-span-3" 
                    placeholder="e.g. gpt-4o, claude-3-opus"
                  />
                </div>

                <div className="grid grid-cols-4 items-center gap-4">
                  <Label htmlFor="apiKey" className="text-right">API Key</Label>
                  <Input 
                    id="apiKey" 
                    type="password"
                    value={apiKey} 
                    onChange={(e) => setApiKey(e.target.value)} 
                    className="col-span-3" 
                    placeholder="Leave empty to keep existing key"
                  />
                </div>
            </div>
            
            <div className="flex justify-end pt-4">
                <Button onClick={handleSaveAI} disabled={loading}>
                    {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Changes
                </Button>
            </div>
          </TabsContent>
          
          <TabsContent value="general" className="space-y-4 py-4">
            <div className="space-y-4">
                <div className="grid grid-cols-4 items-center gap-4">
                  <Label className="text-right">Theme</Label>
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
                  <Label className="text-right">Language</Label>
                   <div className="col-span-3">
                      <Select defaultValue="en">
                        <SelectTrigger>
                          <SelectValue placeholder="Select language" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="en">English</SelectItem>
                          <SelectItem value="zh">Chinese (简体中文)</SelectItem>
                          <SelectItem value="ja">Japanese (日本語)</SelectItem>
                        </SelectContent>
                      </Select>
                      <p className="text-xs text-muted-foreground mt-1">
                        * UI translation coming soon. Currently affects AI prompt language.
                      </p>
                   </div>
                </div>
            </div>
          </TabsContent>
        </Tabs>
      </DialogContent>
    </Dialog>
  )
}
