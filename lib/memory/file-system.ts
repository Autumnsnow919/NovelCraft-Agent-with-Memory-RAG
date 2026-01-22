import fs from 'fs';
import path from 'path';
import { CheckpointService } from './checkpoint-service';

const DATA_ROOT = path.join(process.cwd(), 'data', 'novels');

function getNovelPath(novelId: string) {
  return path.join(DATA_ROOT, novelId);
}

function ensureDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

export const FileSystemMemory = {
  // --- Initialization ---
  initNovel(novelId: string) {
    const root = getNovelPath(novelId);
    ensureDir(path.join(root, 'chapters'));
    ensureDir(path.join(root, 'chapter_memory'));
    
    // Create default files if not exist
    const defaults = {
      'novel_bible.md': '# Novel Bible\n\n## World Rules\n...',
      'style_guide.md': '# Style Guide\n\n## POV\n...',
      'characters.json': '[]',
      'timeline.json': '[]',
      'foreshadowing_ledger.json': '[]'
    };

    for (const [file, content] of Object.entries(defaults)) {
      const p = path.join(root, file);
      if (!fs.existsSync(p)) {
        fs.writeFileSync(p, content, 'utf8');
      }
    }
  },

  // --- Chapter Operations ---
  listChapters(novelId: string) {
    const root = getNovelPath(novelId);
    const chaptersDir = path.join(root, 'chapters');
    ensureDir(chaptersDir);
    
    const files = fs.readdirSync(chaptersDir).filter(f => f.endsWith('.md'));
    const chapters = files.map(f => {
      const content = fs.readFileSync(path.join(chaptersDir, f), 'utf8');
      const chapterNo = parseInt(f.replace('.md', ''));
      // Extract title from first line if possible (# Title)
      const firstLine = content.split('\n')[0] || "";
      const title = firstLine.replace(/^#\s*/, '').trim() || "Untitled";
      return { chapterNo, title };
    });

    return chapters.sort((a, b) => a.chapterNo - b.chapterNo);
  },

  saveChapter(novelId: string, chapterNo: number, content: string) {
    const root = getNovelPath(novelId);
    ensureDir(path.join(root, 'chapters'));
    
    // Pad chapter number (001)
    const padded = chapterNo.toString().padStart(3, '0');
    const filePath = path.join(root, 'chapters', `${padded}.md`);
    
    fs.writeFileSync(filePath, content, 'utf8');
    return filePath;
  },

  deleteChapter(novelId: string, chapterNo: number) {
    const root = getNovelPath(novelId);
    const padded = chapterNo.toString().padStart(3, '0');
    const filePath = path.join(root, 'chapters', `${padded}.md`);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  },

  readChapter(novelId: string, chapterNo: number): string | null {
    const root = getNovelPath(novelId);
    const padded = chapterNo.toString().padStart(3, '0');
    const filePath = path.join(root, 'chapters', `${padded}.md`);
    
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf8');
    }
    return null;
  },

  // --- Core Memory Operations ---
  readCoreMemory(novelId: string, type: 'bible' | 'style' | 'characters' | 'timeline' | 'ledger') {
    const root = getNovelPath(novelId);
    let filename = '';
    
    switch (type) {
      case 'bible': filename = 'novel_bible.md'; break;
      case 'style': filename = 'style_guide.md'; break;
      case 'characters': filename = 'characters.json'; break;
      case 'timeline': filename = 'timeline.json'; break;
      case 'ledger': filename = 'foreshadowing_ledger.json'; break;
    }

    const filePath = path.join(root, filename);
    if (fs.existsSync(filePath)) {
      return fs.readFileSync(filePath, 'utf8');
    }
    return null;
  },

  updateCoreMemory(novelId: string, type: 'bible' | 'style' | 'characters' | 'timeline' | 'ledger', content: string) {
    const root = getNovelPath(novelId);
    let filename = '';
    
    switch (type) {
      case 'bible': filename = 'novel_bible.md'; break;
      case 'style': filename = 'style_guide.md'; break;
      case 'characters': filename = 'characters.json'; break;
      case 'timeline': filename = 'timeline.json'; break;
      case 'ledger': filename = 'foreshadowing_ledger.json'; break;
    }

    const filePath = path.join(root, filename);
    fs.writeFileSync(filePath, content, 'utf8');
  },

  // --- Checkpoint Operations ---
  async createCheckpoint(novelId: string, message: string) {
    const service = new CheckpointService(novelId);
    return await service.saveCheckpoint(message);
  },

  async getCheckpoints(novelId: string) {
    const service = new CheckpointService(novelId);
    return await service.getHistory();
  },

  async restoreCheckpoint(novelId: string, hash: string) {
    const service = new CheckpointService(novelId);
    return await service.restore(hash);
  }
};

