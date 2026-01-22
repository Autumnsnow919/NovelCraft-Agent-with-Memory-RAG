import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { FileSystemMemory } from './file-system';

const DATA_ROOT = path.join(process.cwd(), 'data', 'novels');

export interface Checkpoint {
  hash: string;
  timestamp: string; // ISO
  message: string;
  files: Record<string, string>; // relative path -> content
}

export class CheckpointService {
  private novelId: string;
  private root: string;
  private checkpointsDir: string;

  constructor(novelId: string) {
    this.novelId = novelId;
    this.root = path.join(DATA_ROOT, novelId);
    this.checkpointsDir = path.join(this.root, 'checkpoints');
    
    if (!fs.existsSync(this.checkpointsDir)) {
      fs.mkdirSync(this.checkpointsDir, { recursive: true });
    }
  }

  // Snapshot current state
  async saveCheckpoint(message: string): Promise<string> {
    const files: Record<string, string> = {};
    
    // 1. Chapters
    const chaptersDir = path.join(this.root, 'chapters');
    if (fs.existsSync(chaptersDir)) {
      const chapterFiles = fs.readdirSync(chaptersDir).filter(f => f.endsWith('.md'));
      for (const f of chapterFiles) {
        files[`chapters/${f}`] = fs.readFileSync(path.join(chaptersDir, f), 'utf8');
      }
    }

    // 2. Core Memory
    const memories = ['novel_bible.md', 'style_guide.md', 'characters.json', 'timeline.json', 'foreshadowing_ledger.json'];
    for (const m of memories) {
      const p = path.join(this.root, m);
      if (fs.existsSync(p)) {
        files[m] = fs.readFileSync(p, 'utf8');
      }
    }

    // Create Hash
    const contentStr = JSON.stringify(files);
    const hash = crypto.createHash('sha1').update(contentStr).digest('hex').substring(0, 8);
    
    const checkpoint: Checkpoint = {
      hash,
      timestamp: new Date().toISOString(),
      message,
      files
    };

    const cpPath = path.join(this.checkpointsDir, `${new Date().getTime()}_${hash}.json`);
    fs.writeFileSync(cpPath, JSON.stringify(checkpoint, null, 2), 'utf8');

    return hash;
  }

  async getHistory(): Promise<Checkpoint[]> {
    if (!fs.existsSync(this.checkpointsDir)) return [];
    
    const files = fs.readdirSync(this.checkpointsDir).filter(f => f.endsWith('.json'));
    const checkpoints: Checkpoint[] = [];

    for (const f of files) {
      try {
        const content = fs.readFileSync(path.join(this.checkpointsDir, f), 'utf8');
        checkpoints.push(JSON.parse(content));
      } catch (e) {
        console.error(`Failed to load checkpoint ${f}`, e);
      }
    }

    return checkpoints.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }

  async restore(hash: string) {
    const history = await this.getHistory();
    const target = history.find(c => c.hash === hash);
    if (!target) throw new Error("Checkpoint not found");

    // Restore files
    for (const [relPath, content] of Object.entries(target.files)) {
      const absPath = path.join(this.root, relPath);
      const dir = path.dirname(absPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(absPath, content, 'utf8');
    }
    
    return true;
  }
}
