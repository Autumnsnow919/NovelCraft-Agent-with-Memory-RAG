"use client"

import * as React from "react"
import { Character } from "@/types/memory"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Plus, Trash2, User } from "lucide-react"
import { useTranslation } from "react-i18next";

interface CharacterEditorProps {
  content: string;
  onChange: (newContent: string) => void;
}

export function CharacterEditor({ content, onChange }: CharacterEditorProps) {
  const { t } = useTranslation();
  const [characters, setCharacters] = React.useState<Character[]>([]);

  React.useEffect(() => {
    try {
      const parsed = JSON.parse(content || "[]");
      setCharacters(Array.isArray(parsed) ? parsed : []);
    } catch (e) {
      // If parsing fails, we might be in an intermediate state or empty
      setCharacters([]);
    }
  }, [content]);

  const updateCharacter = (index: number, field: keyof Character, value: any) => {
    const updated = [...characters];
    updated[index] = { ...updated[index], [field]: value };
    setCharacters(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const updateTrait = (charIndex: number, traitIndex: number, value: string) => {
    const updated = [...characters];
    const char = updated[charIndex];
    // Ensure traits is array
    let traits = Array.isArray(char.traits) ? char.traits : (char.traits ? [char.traits as string] : []);
    traits[traitIndex] = value;
    updated[charIndex] = { ...char, traits };
    setCharacters(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const addTrait = (charIndex: number) => {
    const updated = [...characters];
    const char = updated[charIndex];
    let traits = Array.isArray(char.traits) ? char.traits : (char.traits ? [char.traits as string] : []);
    traits.push("");
    updated[charIndex] = { ...char, traits };
    setCharacters(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const removeTrait = (charIndex: number, traitIndex: number) => {
    const updated = [...characters];
    const char = updated[charIndex];
    let traits = Array.isArray(char.traits) ? char.traits : (char.traits ? [char.traits as string] : []);
    traits = traits.filter((_, i) => i !== traitIndex);
    updated[charIndex] = { ...char, traits };
    setCharacters(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const addCharacter = () => {
    const newChar: Character = {
      id: `char_${Date.now()}`,
      name: t('memory.new_character'),
      status: t('memory.active'),
      traits: [],
      relationships: []
    };
    const updated = [...characters, newChar];
    setCharacters(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  const removeCharacter = (index: number) => {
    const updated = characters.filter((_, i) => i !== index);
    setCharacters(updated);
    onChange(JSON.stringify(updated, null, 2));
  };

  return (
    <div className="space-y-4 p-4">
      <div className="flex justify-between items-center">
        <h3 className="text-lg font-medium">{t('memory.characters_title', { count: characters.length })}</h3>
        <Button onClick={addCharacter} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          {t('memory.add_character')}
        </Button>
      </div>

      <div className="grid gap-4">
        {characters.map((char, i) => (
          <Card key={char.id || i}>
            <CardHeader className="pb-2">
              <div className="flex justify-between items-start">
                <CardTitle className="text-base font-bold flex items-center gap-2">
                  <User className="h-4 w-4" />
                  {char.name || t('memory.unnamed')}
                </CardTitle>
                <Button variant="ghost" size="icon" className="h-6 w-6 text-destructive" onClick={() => removeCharacter(i)}>
                  <Trash2 className="h-3 w-3" />
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <Label>{t('common.name')}</Label>
                  <Input 
                    value={char.name} 
                    onChange={(e) => updateCharacter(i, "name", e.target.value)} 
                  />
                </div>
                <div className="space-y-1">
                  <Label>{t('common.id')}</Label>
                  <Input 
                    value={char.id} 
                    onChange={(e) => updateCharacter(i, "id", e.target.value)} 
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label>{t('common.status')}</Label>
                <Input 
                  value={char.status || ""} 
                  onChange={(e) => updateCharacter(i, "status", e.target.value)} 
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between items-center">
                  <Label>{t('memory.traits')}</Label>
                  <Button variant="ghost" size="sm" className="h-6 text-xs" onClick={() => addTrait(i)}>
                    <Plus className="h-3 w-3 mr-1" /> {t('common.add')}
                  </Button>
                </div>
                {Array.isArray(char.traits) ? (
                  char.traits.map((trait, ti) => (
                    <div key={ti} className="flex gap-2">
                      <Input 
                        value={trait} 
                        onChange={(e) => updateTrait(i, ti, e.target.value)}
                        className="h-8 text-sm"
                      />
                      <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" onClick={() => removeTrait(i, ti)}>
                        <XIcon className="h-3 w-3" />
                      </Button>
                    </div>
                  ))
                ) : (
                  <Textarea 
                     value={String(char.traits || "")}
                     onChange={(e) => updateCharacter(i, "traits", e.target.value.split('\n'))}
                     placeholder={t('memory.legacy_format')}
                  />
                )}
              </div>
              
              {/* Relationships can be added similarly, skipping for brevity but basic structure is there */}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  )
}
