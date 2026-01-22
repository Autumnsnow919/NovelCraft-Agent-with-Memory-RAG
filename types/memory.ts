export interface Character {
  id: string;
  name: string;
  status?: string;
  traits?: string[]; // Sometimes it's a string in legacy data, but we prefer array
  relationships?: {
    target: string;
    type: string;
    description: string;
  }[];
  introduced?: boolean;
}

export interface TimelineEvent {
  id: string;
  chapterNo: number;
  timestamp: string;
  description: string;
  participants: string[];
}

export interface LedgerItem {
  id: string;
  status: "planted" | "resolved" | "dropped";
  description: string;
  chapterNo: number;
  resolution?: string;
}

export type MemoryType = "bible" | "style" | "characters" | "timeline" | "ledger";
