import { prisma } from "../prisma";
import { RAGManager } from "./rag/manager";
import { FileSystemMemory } from "./file-system";

export const DBSync = {
  async syncChapter(novelId: string, chapterNo: number, title?: string) {
    const content = FileSystemMemory.readChapter(novelId, chapterNo);
    if (content !== null) {
      // Update DB
      await prisma.chapter.updateMany({
        where: { novelId, chapterNo },
        data: { 
            content,
            ...(title ? { title } : {}) 
        }
      });
      
      // Update RAG
      const rag = new RAGManager(novelId);
      await rag.indexChapter(chapterNo, content);
    }
  },

  async syncCoreMemory(novelId: string, type: 'bible' | 'style' | 'characters' | 'timeline' | 'ledger') {
     // Currently we don't store core memory content in DB columns, only files.
     // But we should index them for RAG.
     const content = FileSystemMemory.readCoreMemory(novelId, type);
     if (content) {
         const rag = new RAGManager(novelId);
         await rag.indexMemory(type, content);
     }
  }
};
