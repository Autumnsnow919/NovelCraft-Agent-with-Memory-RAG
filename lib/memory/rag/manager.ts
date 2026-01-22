import { LocalIndex } from "vectra";
import path from "path";
import { v4 as uuidv4 } from "uuid";
import { getActiveProviderConfig } from "../../agent";

export class RAGManager {
  private index: LocalIndex;
  private indexPath: string;
  private vectorSize = 768; // Default for text-embedding-v4

  constructor(novelId: string) {
    // Store index in local file system: data/vectors/<novelId>
    this.indexPath = path.join(process.cwd(), "data", "vectors", novelId);
    this.index = new LocalIndex(this.indexPath);
  }

  async init() {
    try {
      if (!await this.index.isIndexCreated()) {
        await this.index.createIndex();
        console.log(`Created Vectra index at: ${this.indexPath}`);
      }
    } catch (e) {
      console.error("Failed to init Vectra:", e);
    }
  }

  async indexChunk(content: string, metadata: Record<string, any>) {
    try {
        await this.init();
        
        const embedding = await this.getEmbedding(content);
        
        await this.index.insertItem({
            vector: embedding,
            metadata: {
                content,
                ...metadata,
                indexedAt: Date.now()
            }
        });
    } catch (e) {
        console.error("Indexing failed", e);
    }
  }

  async search(query: string, limit = 5) {
    try {
        await this.init();
        const embedding = await this.getEmbedding(query);
        
        const results = await this.index.queryItems(embedding, query, limit);

        return results.map(r => ({
          score: r.score,
          content: r.item.metadata.content as string,
          metadata: r.item.metadata
        }));
    } catch (e) {
        console.error("RAG Search failed:", e);
        return [];
    }
  }

  async indexChapter(chapterNo: number, content: string) {
    // Basic chunking: split by paragraphs, group into chunks < 1000 chars
    const chunks = this.chunkText(content, 1000);
    
    // Remove old vectors for this chapter?
    // Vectra doesn't support delete by query easily without iterating.
    // For now, we just append. In prod, need to clean up old versions.
    
    for (const chunk of chunks) {
        await this.indexChunk(chunk, { type: 'chapter', chapterNo });
    }
  }

  async indexMemory(type: string, content: string) {
    const chunks = this.chunkText(content, 800);
    for (const chunk of chunks) {
        await this.indexChunk(chunk, { type: 'memory', memoryType: type });
    }
  }

  private chunkText(text: string, maxLen: number): string[] {
    const paragraphs = text.split(/\n\n+/);
    const chunks: string[] = [];
    let current = "";

    for (const para of paragraphs) {
        if ((current.length + para.length) > maxLen && current.length > 0) {
            chunks.push(current);
            current = "";
        }
        current += (current ? "\n\n" : "") + para;
    }
    if (current) chunks.push(current);
    return chunks;
  }

  private async getEmbedding(text: string): Promise<number[]> {
    const config = await getActiveProviderConfig();
    const model = config.embeddingModel || "text-embedding-v4";
    
    try {
        const response = await fetch(`${config.baseUrl}/embeddings`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${config.apiKey}`
            },
            body: JSON.stringify({
                input: text,
                model: model,
                encoding_format: "float" 
            })
        });

        const data = await response.json();
        if (data && data.data && data.data.length > 0) {
            return data.data[0].embedding;
        }
        
        if (data.error) {
             console.error("Embedding API Error:", data.error);
        } else {
             console.warn("Embedding API returned unexpected format:", data);
        }
        
        return new Array(this.vectorSize).fill(0); 
    } catch (e) {
        console.error("Embedding failed", e);
        return new Array(this.vectorSize).fill(0); 
    }
  }
}
